import { useState, useRef, useEffect } from "react";
import { Building2, Package, Plus, Edit, Trash2, Eye, EyeOff, Users, UserPlus, Save, X, Crown, ShieldCheck, Image as ImageIcon, Camera, Search, ShoppingCart, AlertTriangle, Ticket, FileSpreadsheet } from "lucide-react";
import SellerProductForm from "@/components/seller/SellerProductForm";
import ProductBulkImport from "@/components/ProductBulkImport";
import CouponManagerTab from "@/components/coupons/CouponManagerTab";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { triggerImageEmbeddings } from "@/lib/imageEmbedding";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { idGeo } from "@/hooks/useFreight";

const CompanyDashboard = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"produtos" | "membros" | "cupons" | "perfil">("produtos");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);

  const { data: membership } = useQuery({
    queryKey: ["my_company_membership", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members")
        .select("*")
        .eq("user_id", user!.id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { data: comp, error: compErr } = await supabase
        .from("companies")
        .select("*")
        .eq("id", data.company_id)
        .single();
      if (compErr) throw compErr;
      return { ...data, companies: comp };
    },
    enabled: !!user,
  });

  const company = membership?.companies as any;
  const myRole = membership?.role;
  const isOwner = myRole === "owner";
  const canEdit = myRole === "owner" || myRole === "manager" || myRole === "editor";
  const canManageMembers = myRole === "owner" || myRole === "manager";

  const [profileForm, setProfileForm] = useState<any>(null);

  useEffect(() => {
    if (company) {
      setProfileForm({
        description: company.description || "",
        phone: company.phone || "",
        email: company.email || "",
        website: company.website || "",
        address: company.address || "",
        province_id: company.province_id ? String(company.province_id) : "",
        municipality_id: company.municipality_id ? String(company.municipality_id) : "",
        municipality_code: company.municipality_code || "",
      });
    }
  }, [company]);

  const { data: provinces = [] } = useQuery({
    queryKey: ["provinces"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("provinces")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: municipalities = [] } = useQuery({
    queryKey: ["municipalities"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("municipalities")
        .select("id, name, province_id, code")
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const filteredMunicipalities = municipalities.filter(
    (m: any) => profileForm && String(m.province_id) === String(profileForm.province_id)
  );

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["company_products", company?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("company_id", company!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!company,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["company_members", company?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members")
        .select("*")
        .eq("company_id", company!.id)
        .order("role");
      if (error) throw error;
      if (!data || data.length === 0) return [];
      const userIds = [...new Set(data.map((m: any) => m.user_id))];
      const { data: profiles } = await (supabase as any)
        .from("perfis_publicos")
        .select("id, full_name, avatar_url")
        .in("id", userIds);
      const pMap = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
      return data.map((m: any) => ({ ...m, profiles: pMap[m.user_id] || null }));
    },
    enabled: !!company,
  });

  const { data: searchResults = [] } = useQuery({
    queryKey: ["search_users_for_company", memberSearch],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("perfis_publicos")
        .select("id, full_name, avatar_url")
        .ilike("full_name", `%${memberSearch}%`)
        .limit(10);
      if (error) throw error;
      const memberIds = members.map((m: any) => m.user_id);
      return (data || []).filter((p: any) => !memberIds.includes(p.id));
    },
    enabled: memberSearch.length >= 2,
  });

  const { data: editingMedia = [] } = useQuery({
    queryKey: ["company_product_media", editingProduct?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_media")
        .select("*")
        .eq("product_id", editingProduct!.id)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
    enabled: !!editingProduct?.id,
  });

  const { data: editingVariants = [] } = useQuery({
    queryKey: ["company_product_variants_edit", editingProduct?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_variants")
        .select("*")
        .eq("product_id", editingProduct!.id)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
    enabled: !!editingProduct?.id,
  });

  const { data: productCovers = {} } = useQuery({
    queryKey: ["company_product_covers", company?.id],
    queryFn: async () => {
      const productIds = products.map((p: any) => p.id);
      if (productIds.length === 0) return {};
      const { data, error } = await supabase
        .from("product_media")
        .select("product_id, url, thumb_url, is_cover, sort_order")
        .in("product_id", productIds)
        .eq("type", "image")
        .order("is_cover", { ascending: false })
        .order("sort_order", { ascending: true });
      if (error) throw error;
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => {
        if (!map[m.product_id]) map[m.product_id] = m.thumb_url || m.url;
      });
      return map;
    },
    enabled: products.length > 0,
  });

  const saveProduct = useMutation({
    mutationFn: async ({ payload, media, variants }: { payload: any; media: any[]; variants?: any[] }) => {
      const fullPayload = {
        ...payload,
        company_id: company!.id,
        seller_id: null,
        is_active: true,
      };
      let productId = editingProduct?.id;

      if (editingProduct) {
        const { error } = await supabase
          .from("products")
          .update(fullPayload)
          .eq("id", editingProduct.id);
        if (error) throw error;
        await supabase.from("product_media").delete().eq("product_id", editingProduct.id);
        await supabase.from("product_variants").delete().eq("product_id", editingProduct.id);
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert(fullPayload)
          .select("id")
          .single();
        if (error) throw error;
        productId = data.id;
      }

      if (media.length > 0 && productId) {
        const mediaRows = media.map((m: any, i: number) => ({
          product_id: productId,
          url: m.url,
          thumb_url: m.thumb_url || null,
          type: m.type,
          is_cover: m.is_cover,
          sort_order: i,
        }));
        const { data: insertedMedia, error } = await supabase.from("product_media").insert(mediaRows).select("id, type");
        if (error) throw error;
        if (insertedMedia) triggerImageEmbeddings(insertedMedia);
      }

      if (variants && variants.length > 0 && productId) {
        const parents = variants.filter((v: any) => v.name && !v.parent_id);
        const tempIdToDbId: Record<string, string> = {};
        for (let i = 0; i < parents.length; i++) {
          const v = parents[i];
          const row = {
            product_id: productId,
            variant_type: v.variant_type,
            name: v.name,
            value: v.value || null,
            price_override: v.price_override ? parseFloat(v.price_override) : null,
            stock: parseInt(v.stock) || 0,
            image_url: v.image_url || null,
            sort_order: i,
            is_active: true,
            parent_id: null,
          };
          const { data, error } = await supabase
            .from("product_variants")
            .insert(row)
            .select("id")
            .single();
          if (error) throw error;
          tempIdToDbId[v._tempId] = data.id;
        }
        const children = variants.filter((v: any) => v.name && v.parent_id);
        if (children.length > 0) {
          const childRows = children.map((v: any, i: number) => ({
            product_id: productId,
            variant_type: v.variant_type,
            name: v.name,
            value: v.value || null,
            price_override: v.price_override ? parseFloat(v.price_override) : null,
            stock: parseInt(v.stock) || 0,
            image_url: v.image_url || null,
            sort_order: i,
            is_active: true,
            parent_id: tempIdToDbId[v.parent_id] || null,
          }));
          const { error } = await supabase.from("product_variants").insert(childRows);
          if (error) throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company_products"] });
      queryClient.invalidateQueries({ queryKey: ["company_product_covers"] });
      queryClient.invalidateQueries({ queryKey: ["company_product_media"] });
      toast.success(editingProduct ? "Produto atualizado!" : "Produto adicionado!");
      setShowForm(false);
      setEditingProduct(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      if (active) {
        const { count, error: mediaErr } = await supabase
          .from("product_media").select("id", { count: "exact", head: true }).eq("product_id", id);
        if (mediaErr) throw mediaErr;
        if (!count) throw new Error("Este produto ainda não tem nenhuma foto — adiciona pelo menos uma imagem antes de o ativar.");
      }
      const { error } = await supabase
        .from("products")
        .update({ is_active: active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["company_products"] }),
    onError: (e: any) => toast.error(e.message),
  });

  const deleteProduct = useMutation({
    mutationFn: async (id: string) => {
      // A tabela product_media tem uma FK para products sem ON DELETE CASCADE,
      // por isso é preciso apagar os media associados antes de apagar o produto,
      // senão a BD recusa com "violates foreign key constraint product_media_product_id_fkey".
      const { error: mediaError } = await supabase.from("product_media").delete().eq("product_id", id);
      if (mediaError) throw mediaError;

      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company_products"] });
      toast.success("Produto removido");
    },
  });

  const addMember = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      if (members.length >= 11) throw new Error("Limite de 11 membros atingido (10 + dono)");
      const { error } = await supabase
        .from("company_members")
        .insert({ company_id: company!.id, user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company_members"] });
      setMemberSearch("");
      toast.success("Membro adicionado!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeMember = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("company_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company_members"] });
      toast.success("Membro removido");
    },
  });

  const uploadCompanyPhoto = async (file: File, field: "logo_url" | "banner_url") => {
    const ext = file.name.split(".").pop();
    const path = `companies/${company.id}/${field === "logo_url" ? "logo" : "banner"}_${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("sellers")
      .upload(path, file, { upsert: true });
    if (upErr) { toast.error(upErr.message); return; }
    const { data: { publicUrl } } = supabase.storage.from("sellers").getPublicUrl(path);
    const { error } = await supabase
      .from("companies")
      .update({ [field]: publicUrl })
      .eq("id", company.id);
    if (error) { toast.error(error.message); return; }
    queryClient.invalidateQueries({ queryKey: ["my_company_membership"] });
    toast.success(field === "logo_url" ? "Foto de perfil atualizada" : "Foto de capa atualizada");
  };

  const saveProfile = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("companies").update({
        description: profileForm.description,
        phone: profileForm.phone,
        email: profileForm.email,
        website: profileForm.website,
        address: profileForm.address,
        province_id: profileForm.province_id ? idGeo(profileForm.province_id) : null,
        municipality_id: profileForm.municipality_id ? idGeo(profileForm.municipality_id) : null,
        municipality_code: profileForm.municipality_code || null,
      }).eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my_company_membership"] });
      toast.success("Perfil atualizado!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const totalProducts = products.length;
  const activeProducts = products.filter((p: any) => p.is_active).length;
  const hasMunicipalityCode = !!profileForm?.municipality_code;

  const roleLabel: Record<string, string> = {
    owner: "Dono", manager: "Gestor", editor: "Editor", viewer: "Visualizador",
  };

  if (!company) {
    return (
      <div className="min-h-screen bg-background pb-14 md:pb-0">
        <div className="container mx-auto px-3 py-8 text-center max-w-md">
          <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-lg font-bold text-foreground mb-2">Sem empresa associada</h2>
          <p className="text-sm text-muted-foreground">
            A sua conta não pertence a nenhuma empresa. Fale connosco para a associar.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <a href="/reportar-problema?tipo=conta" className="h-11 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">Pedir para associar a minha empresa</a>
            <a href="/conta" className="h-11 inline-flex items-center justify-center rounded-full border border-border text-sm font-bold text-foreground">Voltar à minha conta</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-14 md:pb-0">
      <div className="container mx-auto px-3 py-4 max-w-2xl">

        {/* Header com banner/logo editável */}
        <div className="bg-card rounded-xl border border-border overflow-hidden mb-4">
          <div
            className="relative h-24 bg-muted overflow-hidden group"
            onClick={isOwner ? () => bannerRef.current?.click() : undefined}
          >
            {company.banner_url ? (
              <img src={company.banner_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="w-8 h-8 text-muted-foreground" />
              </div>
            )}
            {isOwner && (
              <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/30 flex items-center justify-center cursor-pointer transition">
                <Camera className="w-6 h-6 text-primary-foreground opacity-0 group-hover:opacity-100 transition" />
              </div>
            )}
            <input
              ref={bannerRef} type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadCompanyPhoto(f, "banner_url"); }}
            />
          </div>
          <div className="px-4 pb-3">
            <div className="flex items-end gap-3 -mt-8 relative z-10">
              <div
                className="w-16 h-16 rounded-full bg-card border-4 border-card overflow-hidden flex items-center justify-center group relative"
                onClick={isOwner ? () => logoRef.current?.click() : undefined}
              >
                {company.logo_url ? (
                  <img src={company.logo_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Building2 className="w-6 h-6 text-primary" />
                )}
                {isOwner && (
                  <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/30 flex items-center justify-center rounded-full cursor-pointer transition">
                    <Camera className="w-4 h-4 text-primary-foreground opacity-0 group-hover:opacity-100 transition" />
                  </div>
                )}
                <input
                  ref={logoRef} type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) uploadCompanyPhoto(f, "logo_url"); }}
                />
              </div>
              <div className="flex-1 pb-1">
                <h1 className="text-lg font-bold text-foreground flex items-center gap-1">
                  {company.name}
                  {company.is_verified && <ShieldCheck className="w-4 h-4 text-blue-500" />}
                </h1>
                <p className="text-[10px] text-muted-foreground">Cargo: {roleLabel[myRole] || myRole}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Aviso global se município não configurado */}
        {isOwner && !company.municipality_code && (
          <div
            className="flex items-start gap-2 rounded-xl px-3 py-2.5 border mb-4 cursor-pointer"
            style={{ background: "rgba(146,64,14,0.07)", borderColor: "rgba(180,100,30,0.35)" }}
            onClick={() => setTab("perfil")}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "#92400E" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "#7C3D10" }}>
                Município de origem não configurado
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "#92400E" }}>
                Sem o município, o frete não é calculado para os compradores.
                Toca aqui para configurar no Perfil.
              </p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setTab("produtos")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg border whitespace-nowrap px-3 ${tab === "produtos" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"}`}
          >
            <Package className="w-4 h-4 inline mr-1" /> Produtos ({products.length})
          </button>
          <button
            onClick={() => setTab("membros")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg border whitespace-nowrap px-3 ${tab === "membros" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"}`}
          >
            <Users className="w-4 h-4 inline mr-1" /> Membros ({members.length})
          </button>
          {canManageMembers && (
            <button
              onClick={() => setTab("cupons")}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border whitespace-nowrap px-3 ${tab === "cupons" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"}`}
            >
              <Ticket className="w-4 h-4 inline mr-1" /> Cupons
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => setTab("perfil")}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border whitespace-nowrap px-3 ${tab === "perfil" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"}`}
            >
              <Edit className="w-4 h-4 inline mr-1" /> Perfil
              {!company.municipality_code && (
                <span className="ml-1 w-2 h-2 rounded-full bg-orange-400 inline-block" />
              )}
            </button>
          )}
        </div>

        {/* ═══ PRODUTOS ═══ */}
        {tab === "produtos" && (
          <>
            {canEdit && !showForm && (
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() => setShowImport(v => !v)}
                  className="flex-1 py-2 bg-card border border-border text-foreground text-xs font-bold rounded-lg flex items-center justify-center gap-1"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Importar
                </button>
                <button
                  onClick={() => { setEditingProduct(null); setShowForm(true); }}
                  className="flex-1 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Novo Produto
                </button>
              </div>
            )}

            {showImport && (
              <div className="mb-3">
                <ProductBulkImport
                  target={{ kind: "company", id: company.id }}
                  onClose={() => setShowImport(false)}
                  onImported={() => queryClient.invalidateQueries({ queryKey: ["company_products", company.id] })}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-card rounded-xl border border-border p-3 text-center">
                <Package className="w-5 h-5 mx-auto mb-1 text-primary" />
                <p className="text-lg font-bold text-foreground">{totalProducts}</p>
                <p className="text-[10px] text-muted-foreground">Produtos</p>
              </div>
              <div className="bg-card rounded-xl border border-border p-3 text-center">
                <Eye className="w-5 h-5 mx-auto mb-1 text-green-500" />
                <p className="text-lg font-bold text-foreground">{activeProducts}</p>
                <p className="text-[10px] text-muted-foreground">Ativos</p>
              </div>
              <div className="bg-card rounded-xl border border-border p-3 text-center">
                <ShoppingCart className="w-5 h-5 mx-auto mb-1 text-amber-500" />
                <p className="text-lg font-bold text-foreground">0</p>
                <p className="text-[10px] text-muted-foreground">Vendas</p>
              </div>
            </div>

            {showForm && canEdit && (
              <SellerProductForm
                editingProduct={editingProduct}
                existingMedia={editingProduct ? editingMedia : []}
                existingVariants={editingProduct ? editingVariants : []}
                onSave={(data, media, variants) => saveProduct.mutate({ payload: data, media, variants })}
                onCancel={() => { setShowForm(false); setEditingProduct(null); }}
                saving={saveProduct.isPending}
              />
            )}

            <div className="space-y-2">
              {products.map((p: any) => {
                const coverUrl = (productCovers as Record<string, string>)[p.id] || p.image_url;
                return (
                  <div
                    key={p.id}
                    className={`bg-card rounded-xl border border-border p-3 flex gap-3 ${!p.is_active ? "opacity-60" : ""}`}
                  >
                    <div className="w-14 h-14 rounded-lg bg-muted flex-shrink-0 overflow-hidden">
                      {coverUrl
                        ? <img src={coverUrl} alt={p.title} className="w-full h-full object-cover" />
                        : <ImageIcon className="w-5 h-5 m-4 text-muted-foreground" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-foreground truncate">{p.title}</h3>
                      <p className="text-xs text-primary font-bold">{Number(p.price).toLocaleString("pt-AO")} Kz</p>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span>{p.is_active ? "Ativo" : "Inativo"}</span>
                        {p.stock != null && <span>• Stock: {p.stock}</span>}
                        {p.badge && <span className="text-primary font-bold">• {p.badge}</span>}
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => { setEditingProduct(p); setShowForm(true); }}
                          className="p-1 rounded hover:bg-accent text-muted-foreground"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => toggleActive.mutate({ id: p.id, active: !p.is_active })}
                          className="p-1 rounded hover:bg-accent text-muted-foreground"
                        >
                          {p.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => deleteProduct.mutate(p.id)}
                          className="p-1 rounded hover:bg-destructive/10 text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!isLoading && products.length === 0 && (
                <p className="text-center py-6 text-sm text-muted-foreground">Sem produtos ainda.</p>
              )}
            </div>
          </>
        )}

        {/* ═══ MEMBROS ═══ */}
        {tab === "membros" && (
          <div>
            <div className="space-y-2 mb-4">
              {members.map((m: any) => (
                <div key={m.id} className="bg-card rounded-xl border border-border p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                      {m.profiles?.avatar_url
                        ? <img src={m.profiles.avatar_url} alt="" className="w-full h-full object-cover" />
                        : <Users className="w-4 h-4 text-primary" />
                      }
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {m.profiles?.full_name || m.user_id.slice(0, 8)}
                      </p>
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                        {m.role === "owner" && <Crown className="w-3 h-3 text-amber-500" />}
                        {roleLabel[m.role] || m.role}
                      </p>
                    </div>
                  </div>
                  {canManageMembers && m.role !== "owner" && m.user_id !== user?.id && (
                    <button
                      onClick={() => removeMember.mutate(m.id)}
                      className="p-2 rounded-lg hover:bg-destructive/10 text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canManageMembers && members.length < 11 && (
              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-1">
                  <UserPlus className="w-4 h-4" /> Adicionar Membro
                </h3>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text" placeholder="Pesquisar utilizador..."
                    value={memberSearch} onChange={e => setMemberSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground"
                  />
                </div>
                {memberSearch.length >= 2 && searchResults.length > 0 && (
                  <div className="bg-muted rounded-lg border border-border max-h-40 overflow-y-auto">
                    {searchResults.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between px-3 py-2 hover:bg-accent transition">
                        <span className="text-sm text-foreground">{p.full_name || p.id.slice(0, 8)}</span>
                        <div className="flex gap-1">
                          {["editor", "viewer"].map(role => (
                            <button
                              key={role}
                              onClick={() => addMember.mutate({ userId: p.id, role })}
                              className="text-[10px] font-bold px-2 py-1 rounded bg-primary/10 text-primary hover:bg-primary/20 transition"
                            >
                              {roleLabel[role]}
                            </button>
                          ))}
                          {isOwner && (
                            <button
                              onClick={() => addMember.mutate({ userId: p.id, role: "manager" })}
                              className="text-[10px] font-bold px-2 py-1 rounded bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 transition"
                            >
                              Gestor
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {memberSearch.length >= 2 && searchResults.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">Nenhum utilizador encontrado.</p>
                )}
                <p className="text-[10px] text-muted-foreground mt-2">{members.length}/11 membros</p>
              </div>
            )}
          </div>
        )}

        {/* ═══ CUPONS ═══ */}
        {tab === "cupons" && canManageMembers && (
          <CouponManagerTab scope="company" ownerId={company.id} heading="Cupons da Empresa" />
        )}

        {/* ═══ PERFIL ═══ */}
        {tab === "perfil" && isOwner && profileForm && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-bold text-foreground">Editar Perfil da Empresa</h3>

            {/* Aviso município em falta */}
            {!hasMunicipalityCode && (
              <div
                className="flex items-start gap-2 rounded-lg px-3 py-2.5 border"
                style={{ background: "rgba(146,64,14,0.07)", borderColor: "rgba(180,100,30,0.35)" }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "#92400E" }} />
                <div>
                  <p className="text-xs font-bold" style={{ color: "#7C3D10" }}>
                    Município de origem obrigatório
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: "#92400E" }}>
                    Sem o município definido, o cálculo de frete não funciona e os compradores
                    não conseguem ver o valor de entrega dos produtos desta empresa.
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Sobre Nós</label>
              <textarea
                value={profileForm.description}
                onChange={e => setProfileForm({ ...profileForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground h-24 resize-none"
                placeholder="Descrição da empresa..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Telefone</label>
                <input
                  value={profileForm.phone}
                  onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground"
                  placeholder="+244..."
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Email</label>
                <input
                  value={profileForm.email}
                  onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground"
                  placeholder="email@empresa.co.ao"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Website</label>
              <input
                value={profileForm.website}
                onChange={e => setProfileForm({ ...profileForm, website: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground"
                placeholder="https://..."
              />
            </div>

            {/* Província */}
            <div>
              <label className="text-xs font-bold mb-1 block text-muted-foreground">
                Província <span className="text-destructive">*</span>
              </label>
              <select
                value={profileForm.province_id}
                onChange={e => setProfileForm({
                  ...profileForm,
                  province_id: e.target.value,
                  municipality_id: "",
                  municipality_code: "",
                })}
                className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground appearance-none"
              >
                <option value="">Seleccionar província…</option>
                {provinces.map((p: any) => (
                  <option key={p.id} value={String(p.id)}>{p.name}</option>
                ))}
              </select>
            </div>

            {/* Município — obrigatório para frete */}
            <div>
              <label
                className="text-xs font-bold mb-1 block flex items-center gap-1"
                style={{ color: !hasMunicipalityCode ? "#92400E" : undefined }}
              >
                {!hasMunicipalityCode && (
                  <AlertTriangle className="w-3 h-3" style={{ color: "#92400E" }} />
                )}
                Município <span className="text-destructive">*</span>
                <span className="text-[10px] font-normal text-muted-foreground ml-1">
                  (necessário para calcular frete)
                </span>
              </label>
              <select
                value={profileForm.municipality_id}
                disabled={!profileForm.province_id}
                onChange={e => {
                  const selected = filteredMunicipalities.find(
                    (m: any) => String(m.id) === e.target.value
                  ) as any;
                  setProfileForm({
                    ...profileForm,
                    municipality_id: e.target.value,
                    municipality_code: selected?.code || "",
                  });
                }}
                className={`w-full px-3 py-2 rounded-lg bg-muted text-sm text-foreground appearance-none disabled:opacity-50 border ${
                  !hasMunicipalityCode && profileForm.province_id
                    ? "border-orange-400"
                    : "border-border"
                }`}
              >
                <option value="">Seleccionar município…</option>
                {filteredMunicipalities.map((m: any) => (
                  <option key={m.id} value={String(m.id)}>{m.name}</option>
                ))}
              </select>
              {profileForm.municipality_code && (
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Código: <span className="font-mono font-bold">{profileForm.municipality_code}</span>
                </p>
              )}
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">
                Endereço <span className="opacity-60">(rua/detalhe, opcional)</span>
              </label>
              <input
                value={profileForm.address}
                onChange={e => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground"
                placeholder="ex: Rua da Missão, nº 42"
              />
            </div>

            {!hasMunicipalityCode && (
              <p className="text-[11px] text-center font-semibold" style={{ color: "#92400E" }}>
                ⚠ Selecciona o município para activar o cálculo de frete
              </p>
            )}

            <button
              onClick={() => saveProfile.mutate()}
              disabled={!profileForm.municipality_code || saveProfile.isPending}
              className="w-full py-2 bg-primary text-primary-foreground text-sm font-bold rounded-lg disabled:opacity-60"
            >
              <Save className="w-4 h-4 inline mr-1" />
              {saveProfile.isPending ? "A guardar..." : "Guardar Alterações"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompanyDashboard;
