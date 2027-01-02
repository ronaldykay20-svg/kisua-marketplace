import { useState, useCallback, useEffect } from "react";
import { useEnderecos, type Endereco } from "@/lib/enderecos";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, MapPin, CreditCard, Truck, CheckCircle, Loader2, ShieldCheck, ImageOff, Upload, FileCheck, X, Building2, Smartphone, Tag, Lock, PackageCheck, Copy, Clock, Banknote } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/hooks/useSupabaseData";
import { textoDaOpcao } from "@/lib/opcoes";
import { useClearCart, useRemoveCartItem } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { abrirPagamentoWipay } from "@/lib/wipay";
import { useUserRole } from "@/hooks/useUserRole";
import { toast } from "sonner";
import FreightCalculator from "@/components/freight/FreightCalculator";
import { useFreight, idGeo } from "@/hooks/useFreight";
import { validateCouponCode, redeemCouponCode, fetchWalletCoupons, markWalletCouponUsed, ValidateCouponResult, WalletCoupon } from "@/lib/coupons";
import { trackEvent } from "@/lib/analytics";
import { isFreeShippingEligible } from "@/lib/freeShipping";
import { marcarCompra, limparCompra } from "@/lib/compraPendente";

const formatPrice = (price: number) =>
  price.toLocaleString("pt-AO").replace(/,/g, ".") + " Kz";

type Step = "address" | "payment" | "confirm" | "success";
const PASSOS: { id: Step; nome: string }[] = [{ id: "address", nome: "Entrega" }, { id: "payment", nome: "Pagamento" }, { id: "confirm", nome: "Confirmar" }];

// Métodos que exigem envio de comprovativo antes de confirmar o pedido
const METHODS_REQUIRING_PROOF = ["bank_transfer"];

// Métodos processados automaticamente pela AppyPay (Pay4All) — substituem o
// antigo "multicaixa_express" manual. O pagamento é confirmado sozinho pelo
// webhook appypay-webhook assim que o cliente paga, sem precisar de comprovativo.
const APPYPAY_METHODS = ["appypay_gpo", "appypay_ref"];

// Formato do state passado pelo botão "Comprar agora" em ProductDetail.tsx
type SoloProductState = {
  productId: string;
  quantity: number;
  variantId: string | null;
};

// Traduz os motivos devolvidos por validate_coupon (RPC) para mensagens amigáveis.
// A RPC é a fonte da verdade; aqui só cobrimos os casos mais comuns e caímos
// num texto genérico para qualquer motivo que não reconheçamos.
const couponErrorMessage = (reason?: string): string => {
  switch (reason) {
    case "not_found":
      return "Cupão não encontrado.";
    case "inactive":
      return "Este cupão já não está activo.";
    case "expired":
      return "Este cupão expirou.";
    case "usage_limit_reached":
      return "Este cupão atingiu o limite de utilizações.";
    case "user_limit_reached":
      return "Já usaste este cupão o número máximo de vezes.";
    case "min_purchase":
      return "O valor da compra não chega ao mínimo deste cupão.";
    default:
      return "Cupão inválido ou expirado.";
  }
};

const Checkout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { hasRole } = useUserRole();
  const clearCart = useClearCart();
  const removeCartItem = useRemoveCartItem();
  const queryClient = useQueryClient();
  const { provinces, municipalities: allMunicipalities, getMunicipalitiesByProvince } = useFreight();

  // ── Modo da compra ────────────────────────────────────────────────────────
  // "solo"      → veio do botão "Comprar agora" (ignora totalmente o carrinho)
  // "selection" → veio do carrinho, mas só com os itens que o utilizador
  //               marcou como seleccionados (o resto do carrinho fica intacto)
  // "cart"      → fallback: usa o carrinho completo (compatibilidade)
  const soloProduct = (location.state as { soloProduct?: SoloProductState } | null)?.soloProduct;
  const isSoloCheckout = !!soloProduct;

  const selectedCartItems = (location.state as { selectedCartItems?: any[] } | null)?.selectedCartItems;
  const isSelectionCheckout = !isSoloCheckout && Array.isArray(selectedCartItems) && selectedCartItems.length > 0;

  // Carrinho real — só é buscado quando NÃO é compra avulsa nem por selecção
  const { data: realCartItems = [], isLoading: realCartLoading } = useCart();

  // Produto avulso — só é buscado quando É compra avulsa
  const { data: soloProductData, isLoading: soloLoading, isError: soloError } = useQuery({
    queryKey: ["checkout_solo_product", soloProduct?.productId, soloProduct?.variantId],
    queryFn: async () => {
      const { data: product, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", soloProduct!.productId)
        .maybeSingle();
      if (error || !product) throw new Error("Produto não encontrado");

      let unitPrice = product.price;
      let opcao = "";
      if (soloProduct!.variantId) {
        const colunas = "id, parent_id, variant_type, name, value, price_override";
        const { data: variant } = await supabase.from("product_variants").select(colunas).eq("id", soloProduct!.variantId).maybeSingle();
        if (variant?.price_override) unitPrice = variant.price_override;
        const { data: mae } = variant?.parent_id
          ? await supabase.from("product_variants").select(colunas).eq("id", variant.parent_id).maybeSingle()
          : { data: null };
        if (variant) opcao = textoDaOpcao(mae, variant);
      }

      const { data: cover } = await supabase
        .from("product_media")
        .select("url")
        .eq("product_id", product.id)
        .eq("is_cover", true)
        .maybeSingle();

      return { ...product, price: unitPrice, image_url: cover?.url || product.image_url, opcao };
    },
    enabled: isSoloCheckout,
    retry: false,
  });

  // ── "cartItems" unificado: a partir daqui, TODO o resto da página usa
  // esta variável e nem sabe se veio do carrinho completo, de uma selecção
  // parcial do carrinho, ou de "Comprar agora".
  const cartItems = isSoloCheckout
    ? (soloProductData
        ? [{
            id: `solo-${soloProduct!.productId}`,
            product_id: soloProduct!.productId,
            variant_id: soloProduct!.variantId,
            quantity: soloProduct!.quantity,
            opcao: (soloProductData as any).opcao,
            products: soloProductData,
          }]
        : [])
    : isSelectionCheckout
      ? selectedCartItems!
      // Artigos em que falta escolher tamanho ou cor ficam no carrinho
      : (realCartItems as any[]).filter((i) => !i.faltaOpcao);

  const cartLoading = isSoloCheckout ? soloLoading : (isSelectionCheckout ? false : realCartLoading);

  const [step, setStep] = useState<Step>("address");
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // Lembra onde a compra ficou, para o aviso de compra por terminar.
  useEffect(() => {
    if (!user) return;
    if (step === "success") limparCompra(user.id);
    else marcarCompra(user.id, {
      passo: step, solo: soloProduct as any, selecao: isSelectionCheckout,
      itens: isSelectionCheckout ? selectedCartItems!.map((i) => i.id) : undefined,
    });
  }, [user?.id, step]);
  const voltar = () => {
    if (step === "success") navigate("/");
    else if (step === "confirm") setStep("payment");
    else if (step === "payment") setStep("address");
    else navigate(-1);
  };
  const [address, setAddress] = useState({
    name: "",
    phone: "",
    street: "",
    provinceId: "",
    provinceName: "",
    municipalityCode: "" as string | null,
    municipalityName: "",
  });
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [freightSelections, setFreightSelections] = useState<any[]>([]);
  const [freightTotal, setFreightTotal] = useState(0);

  // ── Pagamento automático AppyPay (Multicaixa Express / Referência) ──
  const [appypayPhone, setAppypayPhone] = useState("");
  const [appypayResult, setAppypayResult] = useState<{
    referenceNumber: string | null;
    entityNumber: string | null;
  } | null>(null);
  const [appypayError, setAppypayError] = useState<string | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  // WiPay: endereço da página de pagamento, ou a razão de não ter aberto
  const [wipay, setWipay] = useState<{ url?: string; erro?: string } | null>(null);

  // ── Comprovativo de pagamento ──
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState("");

  // ── Cupom de desconto ──
  // O cupom é um desconto que o vendedor/empresa/dropshipper assume — nunca
  // desconta o frete, que é calculado e cobrado à parte pela plataforma.
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<ValidateCouponResult | null>(null);
  const [couponError, setCouponError] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [autoApplyDismissed, setAutoApplyDismissed] = useState(false);

  const handleFreightChange = useCallback((selections: any[], total: number) => {
    setFreightSelections(selections);
    setFreightTotal(total);
  }, []);

  const municipalities = address.provinceId
    ? getMunicipalitiesByProvince(idGeo(address.provinceId))
    : [];

  // ── Endereços guardados: o principal entra sozinho ──
  const { lista: guardados, guardar: guardarEndereco } = useEnderecos();
  const [lembrar, setLembrar] = useState(true);
  const usarEndereco = (e: Endereco) => {
    setAddress({
      name: e.name, phone: e.phone, street: e.street, provinceId: e.province_id || "",
      provinceName: e.province_name || "", municipalityCode: e.municipality_code, municipalityName: e.municipality_name || "",
    });
    setFreightSelections([]);
    setFreightTotal(0);
  };
  useEffect(() => {
    if (guardados.length && !address.name && !address.street) usarEndereco(guardados[0]);
  }, [guardados.length]);
  const jaGuardado = guardados.some((e) => e.street === address.street.trim() && e.municipality_code === address.municipalityCode);

  const productIds = cartItems.map((item: any) => item.product_id);

  // Busca produtos com seller OU company — municipality_code vem SEMPRE do seller/company
  // Também traz os campos de elegibilidade de "pagamento na entrega": se o
  // próprio produto tem a opção desativada, se o vendedor/empresa está
  // autorizado pelo Adm, e — quando o produto vem de um fornecedor — se
  // esse fornecedor também está autorizado.
  const { data: productSellers = [], isLoading: productSellersLoading } = useQuery({
    queryKey: ["checkout_product_sellers", productIds],
    queryFn: async () => {
      if (!productIds.length) return [];
      const { data } = await supabase
        .from("products")
        .select(`
          id, title, price, image_url, seller_id, company_id, weight_kg,
          free_shipping, free_shipping_scope, free_shipping_province_id, free_shipping_municipality_ids,
          cod_disabled, supplier_product_id, is_digital,
          sellers(id, name, municipality_code, logo_url, cover_url, cod_enabled),
          companies(id, name, municipality_code, logo_url, banner_url, cod_enabled),
          supplier_products(supplier_id, suppliers(cod_enabled))
        `)
        .in("id", productIds);
      return data || [];
    },
    enabled: productIds.length > 0,
  });

  // Elegibilidade de "pagamento na entrega" de um produto: o próprio produto
  // não pode ter a opção desativada, o vendedor/empresa que vende tem de
  // estar autorizado pelo Adm, e — se o produto vier de um fornecedor
  // (dropship) — esse fornecedor também tem de estar autorizado.
  const getProductCodEligible = (prod: any): boolean => {
    if (!prod) return false;
    if (prod.cod_disabled) return false;

    const companyRel: any = Array.isArray(prod.companies) ? prod.companies[0] : prod.companies;
    const sellerRel: any = Array.isArray(prod.sellers) ? prod.sellers[0] : prod.sellers;
    const entityCodEnabled = companyRel ? !!companyRel.cod_enabled : !!sellerRel?.cod_enabled;
    if (!entityCodEnabled) return false;

    if (prod.supplier_product_id) {
      const supplierProductRel: any = Array.isArray(prod.supplier_products) ? prod.supplier_products[0] : prod.supplier_products;
      const supplierRel: any = supplierProductRel
        ? (Array.isArray(supplierProductRel.suppliers) ? supplierProductRel.suppliers[0] : supplierProductRel.suppliers)
        : null;
      if (!supplierRel?.cod_enabled) return false;
    }

    return true;
  };

  // O pedido inteiro só pode usar "pagamento na entrega" se TODOS os itens
  // do carrinho forem elegíveis — a app só suporta um método de pagamento
  // por pedido, não dá para misturar COD com transferência no mesmo pedido.
  const cartCodEligible =
    !productSellersLoading &&
    cartItems.length > 0 &&
    cartItems.every((item: any) => getProductCodEligible(productSellers.find((p: any) => p.id === item.product_id)));

  // Se o carrinho deixar de ser elegível para "pagamento na entrega" (ex:
  // o utilizador voltou atrás e mudou o carrinho, ou os dados ainda
  // estavam a carregar quando o método por omissão foi escolhido), troca
  // automaticamente para transferência bancária.
  useEffect(() => {
    if (productSellersLoading) return;
    if (paymentMethod === "cash_on_delivery" && !cartCodEligible) {
      setPaymentMethod("bank_transfer");
    }
  }, [cartCodEligible, paymentMethod, productSellersLoading]);

  // A foto REAL do produto vive em product_media (is_cover = true), não na coluna
  // image_url de products (que ficou obsoleta após a migração R2 → Supabase Storage).
  // Mesmo padrão usado em SearchResults.tsx para listagens de produtos.
  const { data: coverMediaMap = {} } = useQuery({
    queryKey: ["checkout_cover_media", productIds],
    queryFn: async () => {
      if (!productIds.length) return {};
      const { data } = await supabase
        .from("product_media")
        .select("product_id, url")
        .in("product_id", productIds)
        .eq("is_cover", true);
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => { map[m.product_id] = m.url; });
      return map;
    },
    enabled: productIds.length > 0,
  });

  // Resolve a imagem correta de um item do carrinho: capa real -> image_url (legado) -> nada
  const getItemImageUrl = (item: any): string | null => {
    return coverMediaMap[item.product_id] || item.products?.image_url || null;
  };

  // Contas de pagamento ativas (geridas pelo Adm) — busca conforme o método escolhido
  const { data: paymentAccounts = [], isLoading: loadingAccounts } = useQuery({
    queryKey: ["payment_accounts", paymentMethod],
    queryFn: async () => {
      if (!METHODS_REQUIRING_PROOF.includes(paymentMethod)) return [];
      const { data, error } = await supabase
        .from("payment_accounts")
        .select("*")
        .eq("type", paymentMethod)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (error) return [];
      return data || [];
    },
    enabled: METHODS_REQUIRING_PROOF.includes(paymentMethod),
  });

  const requiresProof = METHODS_REQUIRING_PROOF.includes(paymentMethod);
  const isAppyPay = APPYPAY_METHODS.includes(paymentMethod);
  const isAppypayGpo = paymentMethod === "appypay_gpo";
  const appypayPhoneValid = appypayPhone.replace(/\D/g, "").length >= 9;

  // Agrupa por vendedor OU empresa
  // municipality_code vem SEMPRE do seller ou company em tempo real
  const cartGroups = (() => {
    const map = new Map<string, any>();
    for (const item of cartItems as any[]) {
      const prod = productSellers.find((p: any) => p.id === item.product_id);
      if (!prod) continue;

      let entityId: string | null = null;
      let entityName: string = "Vendedor";
      let originMunicipalityCode: string = "";
      let isCompany = false;
      let entityLogoUrl: string | null = null;
      let entityCoverUrl: string | null = null;

      const sellerRel: any = Array.isArray(prod.sellers) ? prod.sellers[0] : prod.sellers;
      const companyRel: any = Array.isArray(prod.companies) ? prod.companies[0] : prod.companies;
      if (sellerRel) {
        entityId = sellerRel.id;
        entityName = sellerRel.name;
        originMunicipalityCode = sellerRel.municipality_code ?? "";
        isCompany = false;
        entityLogoUrl = sellerRel.logo_url ?? null;
        entityCoverUrl = sellerRel.cover_url ?? null;
      } else if (companyRel) {
        entityId = companyRel.id;
        entityName = companyRel.name;
        originMunicipalityCode = companyRel.municipality_code ?? "";
        isCompany = true;
        entityLogoUrl = companyRel.logo_url ?? null;
        entityCoverUrl = companyRel.banner_url ?? null;
      }


      if (!entityId || !originMunicipalityCode) continue;

      if (!map.has(entityId)) {
        map.set(entityId, {
          seller: {
            sellerId: entityId,
            sellerName: entityName,
            originMunicipalityCode,
            logoUrl: entityLogoUrl,
            coverUrl: entityCoverUrl,
          },
          items: [],
          subtotal: 0,
          totalWeightKg: 0,
          isCompany,
        });
      }
      const group = map.get(entityId)!;
      group.items.push({
        id: item.id,
        digital: !!prod.is_digital,
        name: prod.title,
        quantity: item.quantity,
        price: item.products?.price ?? prod.price,
        imageUrl: coverMediaMap[prod.id] || prod.image_url,
        freeShipping: {
          free_shipping_scope: prod.free_shipping_scope,
          free_shipping_province_id: prod.free_shipping_province_id,
          free_shipping_municipality_ids: prod.free_shipping_municipality_ids,
        },
      });
      group.subtotal += (item.products?.price ?? prod.price) * item.quantity;
      // Peso usado no tarifário das empresas transportadoras (frete interprovincial)
      group.totalWeightKg += (prod.weight_kg ?? 0) * item.quantity;
    }
    return Array.from(map.values());
  })();

  // Município de destino seleccionado (id, não código) — usado para saber se
  // algum produto do carrinho tem frete grátis para essa zona.
  const destMunicipalityId = address.municipalityCode
    ? (allMunicipalities.find((m: any) => m.code === address.municipalityCode)?.id ?? null)
    : null;

  // Um grupo (vendedor/empresa) só fica com frete grátis se TODOS os seus
  // itens no carrinho tiverem frete grátis para o município de destino —
  // caso contrário o frete continua a ser calculado normalmente.
  for (const group of cartGroups as any[]) {
    // Um e-book não é transportado, por isso nunca paga frete.
    const eligibleItems = group.items.filter((it: any) =>
      it.digital || isFreeShippingEligible(it.freeShipping ?? {}, destMunicipalityId, allMunicipalities)
    );
    group.soDigital = group.items.length > 0 && group.items.every((it: any) => it.digital);
    group.freeShippingEligible =
      group.soDigital ||
      (destMunicipalityId !== null &&
        group.items.length > 0 &&
        eligibleItems.length === group.items.length);
    // "Parcial" = há pelo menos um produto com frete grátis para este
    // município, mas não todos — o frete continua a ser cobrado, e por isso
    // mostramos um aviso a explicar porquê.
    group.freeShippingPartial =
      destMunicipalityId !== null &&
      eligibleItems.length > 0 &&
      eligibleItems.length < group.items.length;
    group.freeShippingEligibleItemNames = eligibleItems.map((it: any) => it.name);
  }

  // Carrinho só com e-books: não há nada para entregar, só contactos para o envio do ficheiro.
  const soEbooks = cartGroups.length > 0 && (cartGroups as any[]).every((g) => g.soDigital);

  const subtotal = cartItems.reduce((sum: number, item: any) => {
    return sum + (item.products?.price || 0) * item.quantity;
  }, 0);

  // ── Cálculo do desconto do cupom ──────────────────────────────────────────
  // eligibleSubtotal = só a parte do carrinho que pertence ao dono do cupom
  // (vendedor/empresa/loja de dropship), ou o carrinho todo se for cupom de
  // plataforma. O desconto NUNCA é aplicado sobre o frete.
  const getEligibleSubtotal = (c: ValidateCouponResult | null): number => {
    if (!c || !c.valid) return 0;
    if (c.scope === "platform") return subtotal;
    const group = cartGroups.find((g: any) => g.seller.sellerId === c.owner_id);
    return group ? group.subtotal : 0;
  };

  const eligibleSubtotal = getEligibleSubtotal(appliedCoupon);

  const discountAmount = (() => {
    if (!appliedCoupon || eligibleSubtotal <= 0) return 0;
    if (appliedCoupon.discount_type === "percent") {
      const raw = eligibleSubtotal * ((appliedCoupon.discount_value || 0) / 100);
      const capped = appliedCoupon.max_discount_amount
        ? Math.min(raw, appliedCoupon.max_discount_amount)
        : raw;
      return Math.min(capped, eligibleSubtotal);
    }
    // fixo — nunca pode exceder o subtotal elegível (não desconta frete)
    return Math.min(appliedCoupon.discount_value || 0, eligibleSubtotal);
  })();

  // Frete fica sempre de fora do cálculo do desconto.
  const total = subtotal - discountAmount + freightTotal;

  // ── Carteira de cupons (estilo Shein): aplica sozinho o melhor cupom elegível ──
  const { data: walletCoupons = [] } = useQuery({
    queryKey: ["wallet_coupons", user?.id],
    queryFn: fetchWalletCoupons,
    enabled: !!user,
  });

  const { data: cupoesAbertos = [] } = useQuery({
    queryKey: ["checkout_cupoes_abertos"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("coupons")
        .select("code,discount_type,discount_value,min_purchase_amount,expires_at")
        .eq("is_active", true).eq("scope", "platform").limit(10);
      return (data || []).filter((c: any) => !c.expires_at || new Date(c.expires_at) > new Date());
    },
  });

  useEffect(() => {
    if (appliedCoupon || autoApplyDismissed) return;
    if ((walletCoupons as WalletCoupon[]).length === 0) return;
    if (cartGroups.length === 0 || subtotal <= 0) return;

    let best: { coupon: WalletCoupon; elig: number; discount: number } | null = null;
    for (const wc of walletCoupons as WalletCoupon[]) {
      const elig = wc.scope === "platform"
        ? subtotal
        : (cartGroups.find((g: any) => g.seller.sellerId === wc.owner_id)?.subtotal ?? 0);
      if (elig <= 0) continue;
      if (wc.min_purchase_amount && elig < wc.min_purchase_amount) continue;

      const raw = wc.discount_type === "percent"
        ? elig * ((wc.discount_value || 0) / 100)
        : (wc.discount_value || 0);
      const discount = Math.min(
        wc.max_discount_amount ? Math.min(raw, wc.max_discount_amount) : raw,
        elig
      );
      if (!best || discount > best.discount) best = { coupon: wc, elig, discount };
    }

    if (best) {
      validateCouponCode(best.coupon.code)
        .then((result) => {
          if (result.valid) {
            setAppliedCoupon(result);
            toast.success(`Cupão da tua carteira aplicado`);
          }
        })
        .catch(() => {/* silencioso — não bloqueia o checkout */});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletCoupons, cartGroups.length, subtotal, appliedCoupon, autoApplyDismissed]);


  const handleApplyCoupon = async (escolhido?: string) => {
    const code = (escolhido ?? couponInput).trim();
    if (!code) return;
    setCouponError("");
    setValidatingCoupon(true);
    try {
      const result = await validateCouponCode(code);
      if (!result.valid) {
        setAppliedCoupon(null);
        setCouponError(couponErrorMessage(result.reason));
        return;
      }
      const elig = result.scope === "platform"
        ? subtotal
        : (cartGroups.find((g: any) => g.seller.sellerId === result.owner_id)?.subtotal ?? 0);

      if (elig <= 0) {
        setAppliedCoupon(null);
        setCouponError("Este cupão não se aplica a nenhum dos teus produtos.");
        return;
      }
      if (result.min_purchase_amount && elig < result.min_purchase_amount) {
        setAppliedCoupon(null);
        setCouponError(`Este cupão pede uma compra mínima de ${formatPrice(result.min_purchase_amount)} nos produtos elegíveis.`);
        return;
      }

      setAppliedCoupon(result);
      toast.success("Cupão aplicado");
    } catch (e: any) {
      setAppliedCoupon(null);
      setCouponError("Não foi possível validar o cupão. Tenta de novo.");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError("");
    setAutoApplyDismissed(true);
  };

  // ── Seleção e validação do ficheiro de comprovativo ──
  const handleProofSelect = (file: File | undefined | null) => {
    setProofError("");
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";
    if (!isImage && !isPdf) {
      setProofError("Envie uma imagem (JPG/PNG) ou um PDF.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setProofError("O ficheiro deve ter no máximo 8MB.");
      return;
    }

    setProofFile(file);
    if (isImage) {
      setProofPreviewUrl(URL.createObjectURL(file));
    } else {
      setProofPreviewUrl(null); // PDF não tem preview de imagem
    }
  };

  const removeProof = () => {
    setProofFile(null);
    setProofPreviewUrl(null);
    setProofError("");
  };

  // Faz upload do comprovativo para o bucket privado payment-proofs e devolve o path
  const uploadProof = async (): Promise<string> => {
    if (!proofFile || !user) throw new Error("Comprovativo não selecionado");
    const ext = proofFile.name.split(".").pop() || "jpg";
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("payment-proofs").upload(path, proofFile, {
      contentType: proofFile.type,
    });
    if (error) throw error;
    return path;
  };

  const placeOrder = useMutation({
    mutationFn: async () => {
      let paymentProofPath: string | null = null;

      if (requiresProof) {
        if (!proofFile) throw new Error("Por favor anexe o comprovativo de pagamento.");
        setUploadingProof(true);
        try {
          paymentProofPath = await uploadProof();
        } finally {
          setUploadingProof(false);
        }
      }

      const primaryGroup = cartGroups[0];
      const primarySellerId = primaryGroup?.isCompany ? null : primaryGroup?.seller?.sellerId ?? null;

      // NOTA: total, subtotal, discount_amount, freight_amount e
      // payment_verified NÃO são mandados aqui de propósito. Esses valores
      // são calculados e validados no servidor (triggers no Supabase), a
      // partir do preço real dos produtos e do payment_method — o valor
      // que o browser mandar para esses campos é ignorado. Buscamos os
      // valores reais de volta com .select() para usar no resto do fluxo
      // (notificações, analytics), em vez de confiar no cálculo local.
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          user_id: user!.id,
          seller_id: primarySellerId,
          status: "pending",
          shipping_name: address.name,
          shipping_phone: address.phone,
          shipping_province: address.provinceName,
          shipping_city: address.municipalityName,
          shipping_address: address.street,
          shipping_municipality_code: address.municipalityCode,
          payment_method: paymentMethod,
          payment_proof_url: paymentProofPath,
        })
        .select("id, total, subtotal, discount_amount, freight_amount, payment_verified")
        .single();

      if (orderError) throw orderError;

      // unit_price também não é mandado: o servidor busca o preço real do
      // produto/variante no momento do insert e ignora o que vier daqui.
      const items = cartItems.map((item: any) => ({
        order_id: order.id,
        product_id: item.product_id,
        variant_id: item.variant_id || null,
        quantity: item.quantity,
      }));

      const { error: itemsError } = await supabase.from("order_items").insert(items);
      if (itemsError) {
        // Sem artigos o pedido não serve: fica cancelado em vez de perdido
        await supabase.rpc("cancel_order", { p_order_id: order.id });
        throw itemsError;
      }

      if (freightSelections.length > 0) {
        const freightRows = freightSelections.map((s: any) => {
          const group = cartGroups.find((g: any) => g.seller.sellerId === s.sellerId);
          const originMun = group
            ? allMunicipalities.find(
                (m: any) => m.code === group.seller.originMunicipalityCode
              )
            : null;
          return {
            order_id: order.id,
            seller_id: s.sellerId,
            delivery_type: s.deliveryType,
            price: s.price,
            days_min: s.daysMin,
            days_max: s.daysMax,
            source: s.source,
            freight_company_id: s.freightCompanyId ?? null,
            origin_province_id: originMun?.province_id ?? null,
            dest_province_id: destMunicipalityId
              ? allMunicipalities.find((m: any) => m.id === destMunicipalityId)
                  ?.province_id ?? null
              : null,
          };
        });
        await supabase.from("order_freight").insert(freightRows);
      }

      // Regista o resgate do cupom (contabiliza uso, actualiza times_used).
      // Feito depois do pedido criado — se falhar por qualquer razão, não
      // travamos o pedido, só reportamos no console para investigação.
      if (appliedCoupon?.code && discountAmount > 0) {
        try {
          await redeemCouponCode(appliedCoupon.code, eligibleSubtotal, order.id);
          if (appliedCoupon.coupon_id) {
            // Não engolir o erro em silêncio: list_display_coupons também usa
            // user_coupons.is_used como sinal de "já esgotado por este user".
            // Se isto falhar sem deixar rasto, o cupom pode voltar a aparecer
            // como "Apanhar cupom" para quem já o gastou.
            await markWalletCouponUsed(appliedCoupon.coupon_id, order.id).catch((walletErr) => {
              console.error("Falha ao marcar cupom da carteira como usado:", walletErr);
            });
          }
        } catch (couponErr) {
          console.error("Falha ao registar resgate do cupom:", couponErr);
        }
      }

      // Os totais (com entrega e desconto) são os que o servidor calculou
      const { data: totais } = await supabase
        .from("orders")
        .select("total, subtotal, discount_amount, freight_amount, payment_verified")
        .eq("id", order.id)
        .single();
      if (totais) Object.assign(order, totais);

      // ── Cobrança AppyPay (Multicaixa Express automático ou Referência) ──
      // O pedido já existe nesta altura (é exigido pela Edge Function). Uma
      // falha aqui não invalida o pedido já criado — fica registada para
      // mostrarmos na tela de sucesso, em vez de rebentar todo o checkout.
      let appypayChargeResult: { referenceNumber: string | null; entityNumber: string | null } | null = null;
      let appypayChargeError: string | null = null;

      if (isAppyPay) {
        try {
          const { data: chargeData, error: chargeError } = await supabase.functions.invoke(
            "appypay-create-charge",
            {
              body: {
                order_id: order.id,
                method: isAppypayGpo ? "gpo" : "ref",
                phone_number: isAppypayGpo ? appypayPhone.replace(/\D/g, "") : undefined,
              },
            }
          );
          if (chargeError) throw chargeError;
          if (chargeData?.error) throw new Error(chargeData.error);

          appypayChargeResult = {
            referenceNumber: chargeData?.reference_number ?? null,
            entityNumber: chargeData?.entity_number ?? null,
          };
        } catch (chargeCatchErr: any) {
          console.error("Falha ao criar cobrança AppyPay:", chargeCatchErr);
          appypayChargeError =
            chargeCatchErr?.message ||
            "Não foi possível iniciar o pagamento automático. Tente novamente ou escolha outro método.";
        }
      }

      // WiPay: pede a página de pagamento. Se falhar, o pedido fica guardado
      // e dá para pagar depois a partir dele.
      let wipayResult: { url?: string; erro?: string } | null = null;
      if (paymentMethod === "wipay") {
        try {
          wipayResult = { url: await abrirPagamentoWipay(order.id) };
        } catch (e: any) {
          wipayResult = { erro: e.message };
        }
      }

      // Regista o evento de compra no analytics. Feito como "fire and forget"
      // (mesma convenção do useCartActions): se falhar, não deve travar o
      // pedido, que já está criado nas duas linhas acima.
      trackEvent("purchase", {
        metadata: {
          order_id: order.id,
          total: order.total,
          items_count: items.length,
          payment_method: paymentMethod,
          discount_amount: order.discount_amount,
        },
      });

      const payLabel =
        paymentMethod === "cash_on_delivery" ? "Pagamento na entrega" :
        paymentMethod === "bank_transfer" ? "Transferência bancária" :
        paymentMethod === "appypay_gpo" ? "Multicaixa Express" :
        paymentMethod === "appypay_ref" ? "Referência Multicaixa" :
        paymentMethod === "wipay" ? "Multicaixa Express (teste)" :
        paymentMethod === "gpay" ? "Express ou Referência (G-Pay)" :
        paymentMethod;

      if (requiresProof) {
        // Pagamento por comprovativo: o vendedor só é notificado depois da
        // aprovação do Admin/Moderador (feita em /admin/encomendas).
        // Aqui notificamos quem tem de validar o comprovativo, com todos os
        // dados necessários para decidir e cobrar com precisão.
        const { data: reviewers } = await supabase
          .from("user_roles")
          .select("user_id")
          .in("role", ["admin", "moderator"]);

        if (reviewers && reviewers.length > 0) {
          const productLines = cartGroups
            .map((g: any) => {
              const entityLabel = g.isCompany ? "Loja" : "Vendedor";
              const itemLines = g.items
                .map((it: any) => `   • ${it.quantity}× ${it.name} — ${formatPrice(it.price * it.quantity)}`)
                .join("\n");
              return `${entityLabel}: ${g.seller.sellerName}\n${itemLines}`;
            })
            .join("\n\n");

          const reviewNotifications = reviewers.map((r: any) => ({
            user_id: r.user_id,
            title: `📄 Comprovativo por aprovar — Pedido #${order.id.slice(0, 8).toUpperCase()}`,
            message:
              `Comprador: ${address.name} (${address.phone})\n` +
              `Entrega: ${address.municipalityName}, ${address.provinceName}\n` +
              `Método: ${payLabel}\n` +
              `Total: ${formatPrice(order.total)}\n\n` +
              `${productLines}\n\n` +
              `Abra o pedido para ver o comprovativo e aprovar o pagamento.`,
            type: "payment_proof",
            link_url: `/admin/encomendas?pedido=${order.id}`,
            image_path: paymentProofPath,
            is_read: false,
          }));

          await supabase.from("notifications").insert(reviewNotifications as any);
        }
      } else if (paymentMethod === "wipay" || paymentMethod === "gpay") {
        // Quem avisa o vendedor é o servidor, depois de o pagamento ser confirmado.
      } else if (isAppyPay) {
        // Pagamento automático AppyPay: o vendedor só deve saber depois do
        // pagamento estar confirmado. Essa notificação (e a do comprador)
        // é feita pela Edge Function appypay-webhook quando a AppyPay
        // avisa que o pagamento foi concluído — não fazemos nada aqui.
      } else {
        // Pagamento na entrega: segue o fluxo normal, notifica o vendedor já.
        const sellerGroups = cartGroups.filter((g: any) => !g.isCompany);
        const sellerIds = sellerGroups.map((g: any) => g.seller.sellerId);

        if (sellerIds.length > 0) {
          const { data: sellers } = await supabase
            .from("sellers")
            .select("id, user_id")
            .in("id", sellerIds);

          const notifications = (sellers || [])
            .map((s: any) => {
              const group = sellerGroups.find((g: any) => g.seller.sellerId === s.id);
              if (!group) return null;
              const totalItems = group.items.reduce((n: number, it: any) => n + it.quantity, 0);
              const preview = group.items
                .slice(0, 3)
                .map((it: any) => `• ${it.quantity}× ${it.name}`)
                .join("\n");
              const extra = group.items.length > 3
                ? `\n…e mais ${group.items.length - 3} artigo(s)`
                : "";
              return {
                user_id: s.user_id,
                title: `🛒 Novo pedido #${order.id.slice(0, 8).toUpperCase()} — AÇÃO NECESSÁRIA`,
                message:
                  `Comprador: ${address.name} (${address.phone})\n` +
                  `Entrega: ${address.municipalityName}, ${address.provinceName}\n` +
                  `Pagamento: ${payLabel}\n` +
                  `Total do seu grupo: ${group.subtotal.toLocaleString("pt-AO")} Kz  •  ${totalItems} item(s)\n\n` +
                  `${preview}${extra}\n\n` +
                  `Abra o pedido para aceitar e preparar o envio.`,
                type: "order",
                link_url: `/pedido/${order.id}`,
                is_read: false,
              };
            })
            .filter(Boolean);

          if (notifications.length > 0) {
            await supabase.from("notifications").insert(notifications as any);
          }
        }
      }

      // ── Limpeza do carrinho após o pedido ───────────────────────────────
      // - Compra avulsa ("Comprar agora"): o carrinho nunca foi tocado, não
      //   mexemos em nada.
      // - Checkout por selecção: removemos SÓ os itens que foram comprados,
      //   preservando no carrinho tudo o que o utilizador deixou de fora.
      // - Checkout do carrinho completo (fallback): limpa tudo, como antes.
      if (isSelectionCheckout) {
        for (const item of cartItems as any[]) {
          try {
            await removeCartItem.mutateAsync(item.id);
          } catch (removeErr) {
            console.error("Falha ao remover item comprado do carrinho:", removeErr);
          }
        }
      } else if (!isSoloCheckout) {
        await clearCart.mutateAsync();
      }
      return { order, appypayChargeResult, appypayChargeError, wipayResult };
    },
    onSuccess: ({ order, appypayChargeResult, appypayChargeError, wipayResult }) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setCreatedOrderId(order.id);
      setAppypayResult(appypayChargeResult);
      setAppypayError(appypayChargeError);
      setWipay(wipayResult);
      setStep("success");
      if (wipayResult?.url) window.location.assign(wipayResult.url);
      // G-Pay não cobra sozinho: o cliente escolhe o método e toca em Pagar
      if (paymentMethod === "gpay") navigate(`/pagamento/gpay?pedido=${order.id}`, { replace: true });
    },
    onError: (err: any) => {
      toast.error(err.message || "Erro ao criar pedido");
    },
  });

  // Enquanto estiver na tela de sucesso à espera de um pagamento AppyPay,
  // verifica periodicamente se o webhook já confirmou (payment_verified).
  // Pára assim que confirmado — não precisa de continuar a perguntar.
  const { data: paymentStatus } = useQuery({
    queryKey: ["checkout_payment_status", createdOrderId],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("payment_verified")
        .eq("id", createdOrderId!)
        .maybeSingle();
      return data;
    },
    enabled: step === "success" && isAppyPay && !!createdOrderId && !appypayError,
    refetchInterval: (query) => (query.state.data?.payment_verified ? false : 4000),
  });
  const appypayConfirmed = !!paymentStatus?.payment_verified;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${label} copiada`),
      () => toast.error("Não foi possível copiar")
    );
  };

  if (!user) {
    navigate("/auth");
    return null;
  }

  if (cartLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-[#F97316] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Compra avulsa com produto inexistente/inativo — não faz sentido mandar
  // de volta para "/carrinho" (o usuário nem queria comprar do carrinho).
  if (isSoloCheckout && (soloError || cartItems.length === 0) && step !== "success") {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-6 bg-background">
        <div>
          <h2 className="text-lg font-bold mb-2 text-foreground">Não foi possível carregar este produto</h2>
          <p className="text-sm text-muted-foreground mb-4">Ele pode ter sido removido ou estar indisponível.</p>
          <button onClick={() => navigate(-1)} className="text-sm font-semibold text-[#E8531F]">Voltar</button>
        </div>
      </div>
    );
  }

  // Carrinho normal vazio — aqui sim faz sentido mandar para "/carrinho"
  if (!isSoloCheckout && cartItems.length === 0 && step !== "success") {
    navigate("/carrinho");
    return null;
  }

  // O frete tem de estar calculado para TODOS os grupos (vendedor/loja) do
  // pedido antes de poder confirmar. Se o FreightCalculator não conseguiu
  // calcular algum grupo (ex: vendedor sem município de origem definido),
  // "freightSelections" fica incompleto e NÃO deixamos passar em silêncio
  // com frete "0 Kz" — isso escondia o bug de deixar confirmar sem frete real.
  const freightReady = cartGroups.length > 0 && freightSelections.length >= cartGroups.length;

  const canConfirmOrder =
    freightReady &&
    (!requiresProof || (!!proofFile && !proofError)) &&
    (!isAppypayGpo || appypayPhoneValid);

  return (
    <div className="pdp-body min-h-screen bg-white pb-14">
      <header className="sticky top-0 z-30 border-b border-[#F0E8DD] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-2xl px-3 h-14 flex items-center gap-2.5">
          <button onClick={voltar} aria-label="Voltar" className="w-9 h-9 rounded-full border border-[#E5DACB] flex items-center justify-center flex-shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-[19px] font-extrabold text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{step === "success" ? "Pedido feito" : "Finalizar compra"}</h1>
        </div>
        {step !== "success" && (
          <ol className="mx-auto max-w-2xl px-3 pb-2.5 grid grid-cols-3 gap-1.5">
            {PASSOS.map((passo, i) => {
              const actual = PASSOS.findIndex((x) => x.id === step);
              return (
                <li key={passo.id}>
                  <button onClick={() => i < actual && setStep(passo.id)} disabled={i > actual} aria-current={i === actual ? "step" : undefined} className="w-full text-left">
                    <span className={cn("block h-1.5 rounded-full", i <= actual ? "bg-[#F97316]" : "bg-[#F0E8DD]")} />
                    <span className={cn("block mt-1 text-[11.5px]", i === actual ? "font-extrabold text-[#2B1A10]" : "text-[#8a6a4a]")}>{i + 1}. {passo.nome}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <div className="container mx-auto px-3 max-w-2xl pt-3">

        {/* STEP 1: Endereço */}
        {step === "address" && (
          <div className="space-y-3 pb-52">
            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-full bg-[#FFF1E6] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[#E8531F]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground leading-tight">{soEbooks ? "Os teus dados" : "Endereço de entrega"}</h3>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                    {soEbooks ? "Para o vendedor te enviar o e-book" : "Para onde enviamos o teu pedido"}
                  </p>
                </div>
              </div>
              {guardados.length > 0 && (
                <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-3" aria-label="Endereços guardados">
                  {guardados.map((e) => {
                    const este = e.street === address.street && e.municipality_code === address.municipalityCode;
                    return (
                      <button type="button" key={e.id} onClick={() => usarEndereco(e)} aria-pressed={este}
                        className={cn("flex-shrink-0 w-[190px] text-left rounded-xl border p-2.5", este ? "border-[#F97316] bg-[#FFF8F1]" : "border-border bg-white")}>
                        <span className="block text-xs font-extrabold text-[#2B1A10]">{e.label}{e.is_default ? " · principal" : ""}</span>
                        <span className="block text-[11px] text-muted-foreground line-clamp-2">{e.street}, {e.municipality_name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Nome completo</label>
                  <input
                    value={address.name}
                    onChange={e => setAddress(p => ({ ...p, name: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl bg-background border border-border text-base md:text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 focus:border-[#F97316]"
                    placeholder="Como aparece no teu B.I."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Telefone</label>
                  <input
                    value={address.phone}
                    onChange={e => setAddress(p => ({ ...p, phone: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl bg-background border border-border text-base md:text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 focus:border-[#F97316]"
                    placeholder="+244 9XX XXX XXX"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Província</label>
                    <select
                      value={address.provinceId}
                      onChange={e => {
                        const prov = provinces.find(p => String(p.id) === e.target.value);
                        setAddress(prev => ({
                          ...prev,
                          provinceId: e.target.value,
                          provinceName: prov?.name ?? "",
                          municipalityCode: null,
                          municipalityName: "",
                        }));
                      }}
                      className="w-full mt-1 h-10 px-3 py-1 rounded-xl bg-background border border-border text-base md:text-sm text-foreground appearance-none transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 focus:border-[#F97316]"
                    >
                      <option value="">Seleccionar…</option>
                      {provinces.map(p => (
                        <option key={p.id} value={String(p.id)}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Município</label>
                    <select
                      value={address.municipalityCode ?? ""}
                      onChange={e => {
                        const mun = municipalities.find(m => m.code === e.target.value);
                        setAddress(prev => ({
                          ...prev,
                          municipalityCode: e.target.value || null,
                          municipalityName: mun?.name ?? "",
                        }));
                        // Município mudou: o frete antigo já não é válido para o
                        // novo destino. Limpamos até o FreightCalculator recalcular
                        // e chamar onFreightChange de novo com os valores certos.
                        setFreightSelections([]);
                        setFreightTotal(0);
                      }}
                      disabled={!address.provinceId}
                      className="w-full mt-1 h-10 px-3 py-1 rounded-xl bg-background border border-border text-base md:text-sm text-foreground appearance-none transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 focus:border-[#F97316] disabled:opacity-50"
                    >
                      <option value="">Seleccionar…</option>
                      {municipalities.map(m => (
                        <option key={m.id} value={m.code}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Rua / Bairro / Referência</label>
                  <textarea
                    value={address.street}
                    onChange={e => setAddress(p => ({ ...p, street: e.target.value }))}
                    rows={2}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl bg-background border border-border text-base md:text-sm text-foreground resize-none transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30 focus:border-[#F97316]"
                    placeholder="Ex: Rua Amílcar Cabral, nº 12, perto do mercado"
                  />
                </div>
                {user && !jaGuardado && (
                  <label className="flex items-center gap-2 text-[12.5px] text-[#2B1A10]">
                    <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} className="w-4 h-4 accent-[#F97316]" />
                    Guardar este endereço para a próxima compra
                  </label>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 px-1">
              <Truck className="w-4 h-4 text-[#E8531F]" />
              <h3 className="text-sm font-bold text-foreground">{soEbooks ? "Sem entrega nem frete" : "Entrega por loja"}</h3>
            </div>

            <FreightCalculator
              cartGroups={cartGroups}
              destMunicipalityCode={address.municipalityCode}
              onFreightChange={handleFreightChange}
              showAddressSelector={false}
            />
          </div>
        )}

        {step === "address" && (
          <div className="fixed bottom-0 inset-x-0 z-[60] bg-card border-t border-border shadow-[0_-6px_20px_-6px_rgba(0,0,0,0.12)]">
            <div className="container mx-auto max-w-2xl px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">
                  {freightTotal > 0 ? "Total (produtos + frete)" : "Total"}
                </span>
                <span className="text-lg font-extrabold text-foreground tabular-nums">
                  {formatPrice(total)}
                </span>
              </div>

              <button
                onClick={() => {
                  if (user && lembrar && !jaGuardado) {
                    guardarEndereco.mutate({
                      label: "Casa", name: address.name.trim(), phone: address.phone.trim(), street: address.street.trim(),
                      province_id: address.provinceId, province_name: address.provinceName,
                      municipality_code: address.municipalityCode, municipality_name: address.municipalityName,
                    });
                  }
                  setStep("payment");
                }}
                disabled={!address.name || !address.phone || !address.street || !address.municipalityCode || !freightReady}
                className="w-full py-3.5 rounded-[4px] bg-[#F97316] text-white font-bold text-sm disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99] transition-transform flex items-center justify-center gap-1.5"
              >
                Continuar para pagamento
                <ArrowLeft className="w-4 h-4 rotate-180" />
              </button>

              {/* Não deixa avançar para o Pagamento sem uma rota de frete definida
                  para todos os vendedores/lojas do pedido — a notificação aparece
                  aqui, logo no Passo 1, em vez de só lá na confirmação final. */}
              {address.municipalityCode && !freightReady && (
                <p className="text-xs text-center text-destructive font-semibold mt-2">
                  Aguarde o cálculo do frete, ou escolha uma rota alternativa acima
                  (ou levantamento na loja) para poder continuar.
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: Pagamento */}
        {step === "payment" && (
          <div className="space-y-4">
            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-5 h-5 text-[#E8531F]" />
                <h3 className="text-sm font-bold text-foreground">Método de pagamento</h3>
              </div>
              <div className="space-y-2">
                {[
                  { id: "cash_on_delivery", label: "Pagamento na entrega", desc: "Pagas em dinheiro quando receberes" },
                  { id: "bank_transfer", label: "Transferência bancária", desc: "Transferes para a conta do Zangu e anexas o comprovativo" },
                  { id: "wipay", label: "Multicaixa Express (teste)", desc: "Pagamento simulado pela WiPay, não sai dinheiro" },
                  { id: "gpay", label: "Express ou Referência (G-Pay)", desc: "Dinheiro a sério. Em teste: só o Adm vê esta opção" },
                  // AppyPay (Multicaixa Express / Referência) temporariamente escondido:
                  // a conta AppyPay ainda está a devolver 401 (Unauthorized) tanto na
                  // integração direta como no widget oficial deles — a reativar assim
                  // que o suporte da AppyPay confirmar que a conta PRD está ativa.
                  // { id: "appypay_gpo", label: "Multicaixa Express", desc: "Receba um pedido no telemóvel e autorize na hora" },
                  // { id: "appypay_ref", label: "Referência Multicaixa", desc: "Pague depois num ATM ou home banking" },
                ]
                  // "Pagamento na entrega" só aparece se TODOS os itens do carrinho
                  // forem de vendedores/empresas (e fornecedores, quando aplicável)
                  // autorizados pelo Adm, e nenhum produto individualmente a tiver
                  // desativado.
                  .filter(method => method.id !== "cash_on_delivery" || cartCodEligible)
                  .filter(method => method.id !== "gpay" || hasRole("admin"))
                  .map(method => (
                    <button
                      key={method.id}
                      onClick={() => setPaymentMethod(method.id)}
                      aria-pressed={paymentMethod === method.id}
                      className={`w-full text-left flex items-center gap-3 p-3 rounded-[6px] border transition ${
                        paymentMethod === method.id ? "border-[#F97316] bg-[#FFF8F1]" : "border-[#EFE7DC]"
                      }`}
                    >
                      <span className="w-10 h-10 rounded-full bg-[#FFF1E6] flex items-center justify-center flex-shrink-0">
                        {method.id === "cash_on_delivery" ? <Banknote className="w-5 h-5 text-[#E8531F]" /> : method.id === "wipay" || method.id === "gpay" ? <Smartphone className="w-5 h-5 text-[#E8531F]" /> : <Building2 className="w-5 h-5 text-[#E8531F]" />}
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-bold text-foreground">{method.label}</span>
                        <span className="block text-xs text-muted-foreground">{method.desc}</span>
                      </span>
                      <span className={cn("w-5 h-5 rounded-full border-2 flex-shrink-0", paymentMethod === method.id ? "border-[#F97316] border-[6px]" : "border-[#CDBBA3]")} />
                    </button>
                  ))}
              </div>
              {!productSellersLoading && cartItems.length > 0 && !cartCodEligible && (
                <p className="text-[11px] text-muted-foreground pt-2">
                  Pagamento na entrega não está disponível para um ou mais produtos deste pedido.
                </p>
              )}
            </div>

            {/* Dados da conta bancária (transferência) — geridos pelo Adm */}
            {requiresProof && (
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                <div className="flex items-center gap-2 mb-3">
                  <Building2 className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Dados para pagamento</h3>
                </div>

                {loadingAccounts ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : paymentAccounts.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma conta de pagamento disponível neste momento. Por favor contacte o suporte.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {paymentAccounts.map((acc: any) => (
                      <div key={acc.id} className="rounded-lg border border-border bg-background p-3 space-y-1">
                        {acc.bank_name && <p className="text-xs text-muted-foreground">Banco: <span className="font-semibold text-foreground">{acc.bank_name}</span></p>}
                        <p className="text-xs text-muted-foreground">Titular: <span className="font-semibold text-foreground">{acc.account_holder}</span></p>
                        {acc.iban && <p className="text-xs text-muted-foreground">IBAN: <span className="font-semibold text-foreground">{acc.iban}</span></p>}
                        {acc.notes && <p className="text-[11px] text-muted-foreground italic mt-1">{acc.notes}</p>}
                      </div>
                    ))}
                    <p className="text-[11px] text-muted-foreground pt-1">
                      Após transferir, anexe o comprovativo na próxima etapa para confirmarmos o seu pedido.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Multicaixa Express automático — precisa do número que vai receber o pedido de autorização */}
            {isAppypayGpo && (
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                <div className="flex items-center gap-2 mb-3">
                  <Smartphone className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Número Multicaixa Express</h3>
                </div>
                <input
                  type="tel"
                  inputMode="tel"
                  value={appypayPhone}
                  onChange={e => setAppypayPhone(e.target.value)}
                  placeholder="9XX XXX XXX"
                  className="w-full px-3 py-2.5 rounded-lg bg-background border border-border text-base md:text-sm text-foreground"
                />
                <p className="text-[11px] text-muted-foreground mt-2">
                  Vai receber uma notificação neste número para autorizar o pagamento assim que confirmar o pedido.
                </p>
              </div>
            )}

            {/* Referência Multicaixa — a referência só é gerada depois de confirmar o pedido */}
            {paymentMethod === "appypay_ref" && (
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                <div className="flex items-center gap-2 mb-2">
                  <CreditCard className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Referência Multicaixa</h3>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Ao confirmar o pedido, geramos uma referência de pagamento. Pode pagá-la depois num
                  ATM ou no home banking, dentro do prazo indicado — o pedido é confirmado automaticamente
                  assim que o pagamento for recebido.
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => setStep("address")} className="flex-1 py-3 rounded-[4px] border border-border text-foreground font-bold text-sm">
                Voltar
              </button>
              <button onClick={() => setStep("confirm")} className="flex-1 py-3 rounded-[4px] bg-[#F97316] text-white font-bold text-sm">
                Continuar
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Confirmar */}
        {step === "confirm" && (
          <div className="space-y-4">
            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Entrega</h3>
                </div>
                <button onClick={() => setStep("address")} className="text-xs text-[#E8531F] font-semibold">Editar</button>
              </div>
              <p className="text-xs text-muted-foreground">{address.name} — {address.phone}</p>
              <p className="text-xs text-muted-foreground">
                {address.street}, {address.municipalityName}, {address.provinceName}
              </p>
            </div>

            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Pagamento</h3>
                </div>
                <button onClick={() => setStep("payment")} className="text-xs text-[#E8531F] font-semibold">Editar</button>
              </div>
              <p className="text-xs text-muted-foreground">
                {paymentMethod === "cash_on_delivery" ? "Pagamento na entrega" :
                 paymentMethod === "bank_transfer" ? "Transferência bancária" :
                 paymentMethod === "wipay" ? "Multicaixa Express (teste)" :
                 paymentMethod === "gpay" ? "Express ou Referência (G-Pay)" :
                 paymentMethod === "appypay_gpo" ? `Multicaixa Express${appypayPhone ? ` — ${appypayPhone}` : ""}` :
                 "Referência Multicaixa"}
              </p>
            </div>

            {/* Cupom de desconto — desconta apenas os produtos, nunca o frete.
                Vive só aqui no checkout (o carrinho não tem campo de cupom). */}
            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center gap-2 mb-3">
                <Tag className="w-4 h-4 text-[#E8531F]" />
                <h3 className="text-sm font-bold text-foreground">Cupão de desconto</h3>
              </div>

              {!appliedCoupon ? (
                <>
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={e => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Código do cupão"
                      className="flex-1 px-3 py-2 rounded-lg bg-background border border-border text-base md:text-sm text-foreground font-mono"
                    />
                    <button
                      onClick={() => handleApplyCoupon()}
                      disabled={!couponInput.trim() || validatingCoupon}
                      className="px-4 py-2 rounded-lg bg-[#F97316] text-white text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-1 min-w-[84px]"
                    >
                      {validatingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : "Aplicar"}
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-red-500 mt-2">{couponError}</p>}
                  {(cupoesAbertos as any[]).length > 0 && (
                    <div className="mt-2 flex gap-2 overflow-x-auto scrollbar-hide -mx-3.5 px-3.5">
                      {(cupoesAbertos as any[]).map((c) => {
                        const falta = Number(c.min_purchase_amount || 0) - subtotal;
                        return (
                          <button key={c.code} type="button" disabled={falta > 0 || validatingCoupon} onClick={() => { setCouponInput(c.code); handleApplyCoupon(c.code); }}
                            className="flex-shrink-0 rounded-[6px] border border-dashed border-[#F2A66B] bg-[#FFF8F1] px-3 py-1.5 text-left disabled:opacity-55">
                            <span className="block text-[12px] font-extrabold text-[#2B1A10]">{c.code} · {c.discount_type === "percent" ? `-${c.discount_value}%` : `-${formatPrice(c.discount_value)}`}</span>
                            <span className="block text-[10.5px] text-[#8a6a4a]">{falta > 0 ? `Faltam ${formatPrice(falta)}` : "Toca para usar"}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-lg border border-[#F6D3B5] bg-[#FFF8F1]">
                  <div>
                    <p className="text-sm font-bold text-foreground font-mono">{appliedCoupon.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {appliedCoupon.discount_type === "percent"
                        ? `-${appliedCoupon.discount_value}%`
                        : `-${formatPrice(appliedCoupon.discount_value || 0)}`}
                      {" "}• poupa {formatPrice(discountAmount)}
                    </p>
                  </div>
                  <button
                    onClick={removeCoupon}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-destructive/10 text-destructive flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <p className="text-[10px] text-muted-foreground mt-2">
                O desconto aplica-se apenas ao valor dos produtos — o custo do frete não é afectado.
              </p>
            </div>

            {/* Upload do comprovativo — obrigatório para transferência/Multicaixa */}
            {requiresProof && (
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                <div className="flex items-center gap-2 mb-3">
                  <Upload className="w-4 h-4 text-[#E8531F]" />
                  <h3 className="text-sm font-bold text-foreground">Comprovativo de pagamento</h3>
                  <span className="text-[10px] font-bold text-red-500 ml-auto">Obrigatório</span>
                </div>

                {!proofFile ? (
                  <label className="flex flex-col items-center justify-center gap-2 py-6 rounded-lg border-2 border-dashed border-border cursor-pointer hover:border-[#F97316] transition">
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <span className="text-xs font-semibold text-foreground">Toque para anexar imagem ou PDF</span>
                    <span className="text-[10px] text-muted-foreground">JPG, PNG ou PDF — máx. 8MB</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={e => handleProofSelect(e.target.files?.[0])}
                    />
                  </label>
                ) : (
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-background">
                    {proofPreviewUrl ? (
                      <img src={proofPreviewUrl} alt="Comprovativo" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                        <FileCheck className="w-6 h-6 text-[#E8531F]" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground line-clamp-1">{proofFile.name}</p>
                      <p className="text-[10px] text-muted-foreground">{(proofFile.size / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                    <button onClick={removeProof} className="w-8 h-8 rounded-full flex items-center justify-center bg-red-500/10 text-red-500 flex-shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {proofError && <p className="text-xs text-red-500 mt-2">{proofError}</p>}

                <p className="text-[11px] text-muted-foreground mt-2">
                  O seu pedido só será encaminhado ao vendedor depois da nossa equipa confirmar o pagamento.
                </p>
              </div>
            )}

            <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <div className="flex items-center gap-2 mb-3">
                <Truck className="w-4 h-4 text-[#E8531F]" />
                <h3 className="text-sm font-bold text-foreground">Itens ({cartItems.length})</h3>
              </div>
              {isSelectionCheckout && (
                <p className="text-[11px] text-muted-foreground -mt-1 mb-2">
                  Os restantes itens do seu carrinho continuam guardados para depois.
                </p>
              )}
              <div className="space-y-2">
                {cartItems.map((item: any) => {
                  const imageUrl = getItemImageUrl(item);
                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          className="w-12 h-12 rounded-lg object-cover bg-muted"
                          alt={item.products?.title || "Produto"}
                          onError={(e) => {
                            // Se a URL real falhar ao carregar, mostra estado neutro em vez de uma foto de outro produto
                            (e.target as HTMLImageElement).style.display = "none";
                            const sibling = (e.target as HTMLImageElement).nextElementSibling as HTMLElement | null;
                            if (sibling) sibling.style.display = "flex";
                          }}
                        />
                      ) : null}
                      <div
                        className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0"
                        style={{ display: imageUrl ? "none" : "flex" }}
                      >
                        <ImageOff className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-foreground line-clamp-1">{item.products?.title}</p>
                        <p className="text-xs text-muted-foreground">{item.opcao ? `${item.opcao} · ` : ""}Qtd: {item.quantity}</p>
                      </div>
                      <p className="text-sm font-bold text-foreground">
                        {formatPrice((item.products?.price || 0) * item.quantity)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-border mt-3 pt-3 space-y-1.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs text-green-500">
                    <span>Desconto ({appliedCoupon?.code})</span>
                    <span>-{formatPrice(discountAmount)}</span>
                  </div>
                )}
                {freightTotal > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Frete</span>
                    <span>{formatPrice(freightTotal)}</span>
                  </div>
                )}
                {freightTotal === 0 && freightSelections.length > 0 && (
                  <div className="flex justify-between text-xs text-green-500">
                    <span>Frete</span>
                    <span>Grátis</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-foreground pt-1 border-t border-border">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep("payment")} className="flex-1 py-3 rounded-[4px] border border-border text-foreground font-bold text-sm">
                Voltar
              </button>
              <button
                onClick={() => placeOrder.mutate()}
                disabled={placeOrder.isPending || uploadingProof || !canConfirmOrder}
                className="flex-1 py-3 rounded-[4px] bg-[#F97316] text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {(placeOrder.isPending || uploadingProof) ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                Confirmar pedido
              </button>
            </div>
            {!freightReady && (
              <p className="text-[11px] text-center text-red-500 -mt-2 font-semibold">
                Não foi possível calcular o frete para todos os itens. Volte à etapa de
                endereço, confirme o município e aguarde o valor do frete aparecer antes
                de continuar.
              </p>
            )}
            {freightReady && requiresProof && !proofFile && (
              <p className="text-[11px] text-center text-muted-foreground -mt-2">
                Anexe o comprovativo acima para poder confirmar o pedido.
              </p>
            )}
            {freightReady && isAppypayGpo && !appypayPhoneValid && (
              <p className="text-[11px] text-center text-muted-foreground -mt-2">
                Indique o número Multicaixa Express na etapa de pagamento para poder confirmar o pedido.
              </p>
            )}
          </div>
        )}

        {/* SUCCESS */}
        {step === "success" && (
          <div className="text-center py-16">
            {wipay ? (
              <>
                <Smartphone className="w-20 h-20 text-[#E8531F] mx-auto mb-4" />
                <h2 className="text-xl font-black text-foreground mb-2">
                  {wipay.url ? "A abrir o pagamento…" : "Pedido criado, falta pagar"}
                </h2>
                <p className="text-sm text-muted-foreground mb-4 px-2">
                  {wipay.url ? "Vais para a página da WiPay. Se não abrir, toca no botão." : wipay.erro}
                </p>
                {wipay.url && (
                  <a href={wipay.url} className="inline-block mb-4 px-8 py-3 rounded-full bg-[#158A4A] text-white font-bold text-sm">Pagar agora</a>
                )}
              </>
            ) : isAppyPay && appypayError ? (
              <>
                <ShieldCheck className="w-20 h-20 text-yellow-500 mx-auto mb-4" />
                <h2 className="text-xl font-black text-foreground mb-2">Pedido criado, pagamento pendente</h2>
                <p className="text-sm text-muted-foreground mb-6 px-2">
                  O seu pedido foi registado, mas não conseguimos iniciar o pagamento automático agora
                  ({appypayError}). Pode tentar novamente a partir dos seus pedidos, ou contactar o suporte.
                </p>
              </>
            ) : isAppyPay && !appypayConfirmed ? (
              <>
                {isAppypayGpo ? (
                  <Smartphone className="w-20 h-20 text-[#E8531F] mx-auto mb-4" />
                ) : (
                  <Clock className="w-20 h-20 text-[#E8531F] mx-auto mb-4" />
                )}
                <h2 className="text-xl font-black text-foreground mb-2">
                  {isAppypayGpo ? "A aguardar autorização" : "A aguardar pagamento"}
                </h2>
                <p className="text-sm text-muted-foreground mb-4 px-2">
                  {isAppypayGpo
                    ? `Enviámos um pedido de pagamento para ${appypayPhone}. Abra a app ou o menu Multicaixa Express no seu telemóvel e autorize o pagamento.`
                    : "Pague a referência abaixo num ATM ou no home banking, dentro do prazo. O pedido é confirmado automaticamente assim que recebermos o pagamento."}
                </p>

                {!isAppypayGpo && (appypayResult?.entityNumber || appypayResult?.referenceNumber) && (
                  <div className="max-w-xs mx-auto mb-6 space-y-2">
                    {appypayResult?.entityNumber && (
                      <button
                        onClick={() => copyToClipboard(appypayResult.entityNumber!, "Entidade")}
                        className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card"
                      >
                        <div className="text-left">
                          <p className="text-[10px] text-muted-foreground">Entidade</p>
                          <p className="text-sm font-bold text-foreground font-mono">{appypayResult.entityNumber}</p>
                        </div>
                        <Copy className="w-4 h-4 text-muted-foreground" />
                      </button>
                    )}
                    {appypayResult?.referenceNumber && (
                      <button
                        onClick={() => copyToClipboard(appypayResult.referenceNumber!, "Referência")}
                        className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card"
                      >
                        <div className="text-left">
                          <p className="text-[10px] text-muted-foreground">Referência</p>
                          <p className="text-sm font-bold text-foreground font-mono">{appypayResult.referenceNumber}</p>
                        </div>
                        <Copy className="w-4 h-4 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  A verificar automaticamente…
                </div>
              </>
            ) : (
              <>
                <CheckCircle className="w-20 h-20 text-[#E8531F] mx-auto mb-4" />
                <h2 className="text-xl font-black text-foreground mb-2">
                  {isAppyPay ? "Pagamento confirmado!" : "Pedido confirmado!"}
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  {requiresProof
                    ? "Recebemos o seu comprovativo. Vamos confirmar o pagamento e o seu pedido será encaminhado ao vendedor em breve."
                    : isAppyPay
                      ? "O seu pagamento foi confirmado e o pedido já foi encaminhado ao vendedor."
                      : "O seu pedido foi criado com sucesso. Acompanhe o estado na secção de pedidos."}
                </p>
              </>
            )}
            <div className="flex flex-col gap-3 max-w-xs mx-auto">
              {createdOrderId && (
                <button onClick={() => navigate(`/pedido/${createdOrderId}`)} className="py-3 rounded-full bg-[#F97316] text-white font-bold text-sm">
                  Acompanhar este pedido
                </button>
              )}
              <button onClick={() => navigate("/pedidos")} className="py-3 rounded-full border border-border text-foreground font-bold text-sm">
                Ver os meus pedidos
              </button>
              <button onClick={() => navigate("/")} className="py-3 text-[14px] font-extrabold text-[#0053E2]">
                Continuar a comprar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Checkout;
