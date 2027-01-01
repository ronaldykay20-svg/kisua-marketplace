-- SÓ PARA A BASE DE TESTE "Zangu Teste" (yezgexdtbfbriytqujsr).
-- Nunca correr na base do site real: lá estas peças já são outras.
-- Traz o que faltava para o site de teste funcionar de ponta a ponta:
-- províncias e municípios, frete, pedidos, cupões, promoções e leilões.
-- Os dados inventados estão marcados como exemplo.

-- ── Províncias (21, Lei 14/24) e municípios ───────────────────────────
insert into public.provinces (name)
select v from unnest(array['Bengo','Benguela','Bié','Cabinda','Cuando','Cuanza Norte','Cuanza Sul','Cubango','Cunene','Huambo','Huíla','Icolo e Bengo','Luanda','Lunda Norte','Lunda Sul','Malanje','Moxico','Moxico Leste','Namibe','Uíge','Zaire']) v
where not exists (select 1 from public.provinces p where p.name = v);

insert into public.municipalities (code, name, province_id)
select x.code, x.nome, p.id from (values
  ('Luanda','LUA-BEL','Belas'), ('Luanda','LUA-CAC','Cacuaco'), ('Luanda','LUA-CAZ','Cazenga'), ('Luanda','LUA-ING','Ingombota'),
  ('Luanda','LUA-KIL','Kilamba Kiaxi'), ('Luanda','LUA-MAI','Maianga'), ('Luanda','LUA-RAN','Rangel'), ('Luanda','LUA-SAM','Samba'),
  ('Luanda','LUA-SBZ','Sambizanga'), ('Luanda','LUA-TAL','Talatona'), ('Luanda','LUA-VIA','Viana'),
  ('Bengo','BGO-DAN','Dande'), ('Benguela','BGU-BGU','Benguela'), ('Benguela','BGU-LOB','Lobito'), ('Bié','BIE-CUI','Cuíto'),
  ('Cabinda','CAB-CAB','Cabinda'), ('Cuando','CDO-MAV','Mavinga'), ('Cuanza Norte','CNO-CAZ','Cazengo'), ('Cuanza Sul','CSU-SUM','Sumbe'),
  ('Cubango','CUB-MEN','Menongue'), ('Cunene','CNN-CUA','Cuanhama'), ('Huambo','HUA-HUA','Huambo'), ('Huíla','HUI-LUB','Lubango'),
  ('Icolo e Bengo','ICB-CAT','Catete'), ('Lunda Norte','LNO-CHI','Chitato'), ('Lunda Sul','LSU-SAU','Saurimo'), ('Malanje','MAL-MAL','Malanje'),
  ('Moxico','MOX-LUE','Moxico'), ('Moxico Leste','MXL-CAZ','Cazombo'), ('Namibe','NAM-MOC','Moçâmedes'), ('Uíge','UIG-UIG','Uíge'),
  ('Zaire','ZAI-MBK','Mbanza Kongo')
) x(prov, code, nome) join public.provinces p on p.name = x.prov
where not exists (select 1 from public.municipalities m where m.code = x.code);

-- Cada loja de exemplo fica num município de Luanda (é a origem do frete)
with s as (
  select id, row_number() over (order by created_at, id) rn from public.sellers where municipality_code is null
), m as (
  select mu.id, mu.code, mu.province_id, row_number() over (order by mu.code) rn, count(*) over () n
  from public.municipalities mu join public.provinces p on p.id = mu.province_id where p.name = 'Luanda'
)
update public.sellers v set municipality_code = m.code, municipality_id = m.id, province_id = m.province_id
from s join m on m.rn = ((s.rn - 1) % m.n) + 1 where v.id = s.id;

-- ── Colunas que o site já pede ────────────────────────────────────────
alter table public.products add column if not exists supplier_product_id uuid references public.supplier_products(id) on delete set null;
alter table public.products add column if not exists promotion_ends_at timestamptz;

alter table public.freight_settings add column if not exists default_price_kwz numeric default 1500;
alter table public.freight_settings add column if not exists force_default_for_sellers boolean default false;
alter table public.freight_settings add column if not exists free_shipping_threshold numeric;
alter table public.freight_settings add column if not exists allow_seller_custom boolean default true;
alter table public.freight_settings add column if not exists currency text default 'AOA';
insert into public.freight_settings (currency) select 'AOA' where not exists (select 1 from public.freight_settings);

-- ── Frete ─────────────────────────────────────────────────────────────
create or replace function public.calculate_freight(
  p_seller_id uuid, p_origin_municipality text, p_dest_municipality text,
  p_delivery_type text default 'standard', p_weight_kg numeric default 0)
returns jsonb language plpgsql stable set search_path = '' as $$
declare o public.municipalities; d public.municipalities; preco numeric; dmin int; dmax int; zona text;
begin
  select * into o from public.municipalities where code = p_origin_municipality limit 1;
  select * into d from public.municipalities where code = p_dest_municipality limit 1;
  if o.id is null or d.id is null then
    return jsonb_build_object('price',0,'days_min',0,'days_max',0,'source','error','currency','AOA','error','Ainda não entregamos neste município.');
  end if;
  if o.id = d.id then preco := 1000; dmin := 1; dmax := 2; zona := 'mesmo_municipio';
  elsif o.province_id = d.province_id then preco := 1500; dmin := 2; dmax := 3; zona := 'mesma_provincia';
  else preco := 3500; dmin := 4; dmax := 8; zona := 'outra_provincia';
  end if;
  preco := preco + greatest(ceil(coalesce(p_weight_kg,0)) - 5, 0) * 250;
  if p_delivery_type = 'express' then
    if zona = 'outra_provincia' then
      return jsonb_build_object('price',0,'days_min',0,'days_max',0,'source','error','currency','AOA','error','Sem entrega rápida para esta zona.');
    end if;
    preco := preco + 1000; dmin := 1; dmax := 1;
  end if;
  return jsonb_build_object('price',preco,'days_min',dmin,'days_max',dmax,'source','zona','currency','AOA','zone_type',zona);
end $$;

create table if not exists public.order_freight (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid, delivery_type text, price numeric not null default 0, days_min int, days_max int,
  source text, freight_company_id uuid, origin_province_id uuid, dest_province_id uuid,
  created_at timestamptz not null default now());
alter table public.order_freight enable row level security;
drop policy if exists frete_do_proprio on public.order_freight;
create policy frete_do_proprio on public.order_freight for all to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()))
  with check (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- ── Cupões ────────────────────────────────────────────────────────────
alter table public.coupons add column if not exists times_used int not null default 0;
alter table public.coupons add column if not exists starts_at timestamptz not null default now();
alter table public.coupons add column if not exists created_by uuid;

create table if not exists public.user_coupons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  is_used boolean not null default false, used_at timestamptz, order_id uuid,
  collected_at timestamptz not null default now(),
  unique (user_id, coupon_id));
alter table public.user_coupons enable row level security;
drop policy if exists cupoes_do_proprio on public.user_coupons;
create policy cupoes_do_proprio on public.user_coupons for select to authenticated using (user_id = auth.uid());

create or replace function public.validate_coupon(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.coupons; usos int;
begin
  select * into c from public.coupons where upper(code) = upper(trim(p_code)) limit 1;
  if c.id is null then return jsonb_build_object('valid',false,'reason','not_found'); end if;
  if not coalesce(c.is_active,false) or c.starts_at > now() then return jsonb_build_object('valid',false,'reason','inactive'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('valid',false,'reason','expired'); end if;
  if coalesce(c.usage_limit,0) > 0 and c.times_used >= c.usage_limit then return jsonb_build_object('valid',false,'reason','usage_limit_reached'); end if;
  if auth.uid() is not null and coalesce(c.usage_limit_per_user,0) > 0 then
    select count(*) into usos from public.user_coupons where user_id = auth.uid() and coupon_id = c.id and is_used;
    if usos >= c.usage_limit_per_user then return jsonb_build_object('valid',false,'reason','user_limit_reached'); end if;
  end if;
  return jsonb_build_object('valid',true,'coupon_id',c.id,'code',c.code,'title',c.title,'discount_type',c.discount_type,
    'discount_value',c.discount_value,'scope',c.scope,'owner_id',c.owner_id,
    'min_purchase_amount',c.min_purchase_amount,'max_discount_amount',nullif(c.max_discount_amount,0));
end $$;

create or replace function public.redeem_coupon(p_code text, p_eligible_subtotal numeric, p_order_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb; c public.coupons; base numeric; desconto numeric; o public.orders;
begin
  if auth.uid() is null then return jsonb_build_object('success',false,'reason','not_authenticated'); end if;
  v := public.validate_coupon(p_code);
  if not (v->>'valid')::boolean then return jsonb_build_object('success',false,'reason',v->>'reason'); end if;
  select * into c from public.coupons where id = (v->>'coupon_id')::uuid;
  select * into o from public.orders where id = p_order_id and user_id = auth.uid();
  if o.id is null then return jsonb_build_object('success',false,'reason','not_found'); end if;
  -- o valor vem do pedido na base, não do que o navegador manda
  base := least(coalesce(p_eligible_subtotal,0), o.subtotal);
  if base < coalesce(c.min_purchase_amount,0) then return jsonb_build_object('success',false,'reason','min_purchase'); end if;
  if c.discount_type = 'percent' then desconto := base * c.discount_value / 100; else desconto := c.discount_value; end if;
  if coalesce(c.max_discount_amount,0) > 0 then desconto := least(desconto, c.max_discount_amount); end if;
  desconto := round(least(desconto, base));
  update public.orders set discount_amount = desconto, total = subtotal - desconto + freight_amount, updated_at = now() where id = o.id;
  update public.coupons set times_used = times_used + 1 where id = c.id;
  return jsonb_build_object('success',true,'discount_applied',desconto,'coupon_id',c.id);
end $$;

create or replace function public.collect_coupon(p_coupon_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return jsonb_build_object('success',false,'reason','not_authenticated'); end if;
  if not exists (select 1 from public.coupons where id = p_coupon_id and is_active and (expires_at is null or expires_at > now())) then
    return jsonb_build_object('success',false,'reason','expired');
  end if;
  insert into public.user_coupons (user_id, coupon_id) values (auth.uid(), p_coupon_id) on conflict do nothing;
  return jsonb_build_object('success',true);
end $$;

create or replace function public.list_collected_coupon_ids()
returns table (coupon_id uuid) language sql stable security definer set search_path = '' as $$
  select u.coupon_id from public.user_coupons u where u.user_id = auth.uid()
$$;

drop function if exists public.list_wallet_coupons();
create function public.list_wallet_coupons()
returns table (wallet_id uuid, coupon_id uuid, id uuid, code text, title text, discount_type text, discount_value numeric,
  scope text, owner_id uuid, min_purchase_amount numeric, max_discount_amount numeric, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select u.id, c.id, c.id, c.code, c.title, c.discount_type, c.discount_value, c.scope, c.owner_id,
         c.min_purchase_amount, nullif(c.max_discount_amount,0), c.expires_at
  from public.user_coupons u join public.coupons c on c.id = u.coupon_id
  where u.user_id = auth.uid() and not u.is_used and c.is_active and (c.expires_at is null or c.expires_at > now())
$$;

create or replace function public.mark_wallet_coupon_used(p_coupon_id uuid, p_order_id uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.user_coupons (user_id, coupon_id, is_used, used_at, order_id)
  select auth.uid(), p_coupon_id, true, now(), p_order_id where auth.uid() is not null
  on conflict (user_id, coupon_id) do update set is_used = true, used_at = now(), order_id = excluded.order_id
$$;

create or replace function public.list_display_coupons(p_product_ids uuid[] default null)
returns setof public.coupons language sql stable set search_path = '' as $$
  select c.* from public.coupons c
  where c.is_active and (c.expires_at is null or c.expires_at > now())
    and (c.scope = 'platform' or p_product_ids is null or exists (
      select 1 from public.products p where p.id = any(p_product_ids) and (p.seller_id = c.owner_id or p.company_id = c.owner_id)))
  order by c.discount_value desc
$$;

create or replace function public.list_welcome_coupons()
returns setof public.coupons language sql stable set search_path = '' as $$
  select * from public.coupons where is_active and show_in_welcome_popup and (expires_at is null or expires_at > now())
$$;

insert into public.coupons (code, title, discount_type, discount_value, scope, min_purchase_amount, max_discount_amount, usage_limit_per_user, usage_limit, is_active, expires_at)
select * from (values
  ('ZANGU10', '10% na primeira compra (exemplo)', 'percent', 10::numeric, 'platform', 10000::numeric, 5000::numeric, 1::numeric, 0::numeric, true, now() + interval '90 days'),
  ('MENOS2000', '2 000 Kz em compras a partir de 25 000 Kz (exemplo)', 'fixed', 2000::numeric, 'platform', 25000::numeric, 0::numeric, 3::numeric, 0::numeric, true, now() + interval '60 days')
) x(code,title,discount_type,discount_value,scope,min_purchase_amount,max_discount_amount,usage_limit_per_user,usage_limit,is_active,expires_at)
where not exists (select 1 from public.coupons c where c.code = x.code);

-- ── Pedidos ───────────────────────────────────────────────────────────
create or replace function public.teste_preparar_pedido()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.order_number := coalesce(new.order_number, 'ZG-' || to_char(now(),'YYMMDD') || '-' || upper(substr(replace(new.id::text,'-',''),1,5)));
  new.status := 'pending'; new.payment_verified := false;
  new.subtotal := 0; new.total := 0; new.discount_amount := 0; new.freight_amount := 0;
  return new;
end $$;
drop trigger if exists teste_preparar_pedido on public.orders;
create trigger teste_preparar_pedido before insert on public.orders for each row execute function public.teste_preparar_pedido();

create or replace function public.teste_preco_do_item()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.products; v numeric; capa text;
begin
  select * into p from public.products where id = new.product_id;
  if p.id is null then raise exception 'Produto não encontrado'; end if;
  select price_override into v from public.product_variants where id = new.variant_id and product_id = p.id;
  select url into capa from public.product_media where product_id = p.id and is_cover limit 1;
  new.quantity := greatest(coalesce(new.quantity,1), 1);
  new.unit_price := coalesce(nullif(v,0), p.price);
  new.price := new.unit_price;
  new.title := p.title; new.product_title := p.title;
  new.image_url := coalesce(capa, p.image_url);
  new.seller_id := p.seller_id;
  new.status := 'pending';
  return new;
end $$;
drop trigger if exists teste_preco_do_item on public.order_items;
create trigger teste_preco_do_item before insert on public.order_items for each row execute function public.teste_preco_do_item();

create or replace function public.teste_somar_pedido()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.orders o set
    subtotal = coalesce((select sum(i.unit_price * i.quantity) from public.order_items i where i.order_id = o.id),0),
    freight_amount = coalesce((select sum(f.price) from public.order_freight f where f.order_id = o.id),0),
    updated_at = now()
  where o.id = new.order_id;
  update public.orders set total = greatest(subtotal - discount_amount, 0) + freight_amount, shipping_cost = freight_amount where id = new.order_id;
  return new;
end $$;
drop trigger if exists teste_somar_itens on public.order_items;
create trigger teste_somar_itens after insert on public.order_items for each row execute function public.teste_somar_pedido();
drop trigger if exists teste_somar_frete on public.order_freight;
create trigger teste_somar_frete after insert on public.order_freight for each row execute function public.teste_somar_pedido();

create or replace function public.teste_pedido_registado()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_tracking (order_id, status, note, created_by) values (new.id, 'pending', 'Pedido recebido', new.user_id);
    insert into public.notifications (user_id, type, title, message, link_url)
    values (new.user_id, 'order', 'Pedido recebido', 'O teu pedido ' || new.order_number || ' foi registado.', '/pedido/' || new.id);
  elsif new.status is distinct from old.status then
    insert into public.order_tracking (order_id, status, created_by) values (new.id, new.status, auth.uid());
    insert into public.notifications (user_id, type, title, message, link_url)
    values (new.user_id, 'order', 'Pedido actualizado',
      'O teu pedido ' || coalesce(new.order_number,'') || ' está ' ||
      case new.status when 'confirmed' then 'confirmado.' when 'shipped' then 'a caminho.' when 'delivered' then 'entregue.' when 'cancelled' then 'cancelado.' else 'actualizado.' end,
      '/pedido/' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists teste_pedido_novo on public.orders;
create trigger teste_pedido_novo after insert on public.orders for each row execute function public.teste_pedido_registado();
drop trigger if exists teste_pedido_estado on public.orders;
create trigger teste_pedido_estado after update of status on public.orders for each row execute function public.teste_pedido_registado();

create or replace function public.confirm_order_received(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set status = 'delivered', updated_at = now()
  where id = p_order_id and user_id = auth.uid() and status in ('confirmed','shipped');
  if not found then raise exception 'Este pedido ainda não pode ser confirmado.'; end if;
end $$;

-- Cancelar enquanto o pedido ainda não foi confirmado
create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set status = 'cancelled', updated_at = now()
  where id = p_order_id and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Este pedido já não pode ser cancelado.'; end if;
end $$;

-- Cada um só vê e cria linhas dos seus próprios pedidos
drop policy if exists inserir_autenticado on public.order_items;
drop policy if exists itens_do_proprio_criar on public.order_items;
create policy itens_do_proprio_criar on public.order_items for insert to authenticated
  with check (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
drop policy if exists so_autenticados on public.order_items;
drop policy if exists itens_ler on public.order_items;
create policy itens_ler on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  or seller_id = public.get_seller_id(auth.uid()) or public.has_role(auth.uid(), 'admin'));
drop policy if exists so_autenticados on public.order_tracking;
drop policy if exists historico_ler on public.order_tracking;
create policy historico_ler on public.order_tracking for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()) or public.has_role(auth.uid(), 'admin'));

-- Pedidos de ajuda: quem escreve não pode ler os dos outros
drop policy if exists leitura_publica on public.support_tickets;
drop policy if exists tickets_so_admin on public.support_tickets;
create policy tickets_so_admin on public.support_tickets for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- Conta bancária de exemplo: não existe, é só para experimentar a compra
insert into public.payment_accounts (type, bank_name, account_holder, iban, notes, is_active, sort_order)
select 'bank_transfer', 'Banco de Exemplo (não transferir)', 'CONTA FICTÍCIA — site de teste', 'AO06 0000 0000 0000 0000 0000 0',
       'Site de teste. Não transfiras dinheiro: esta conta não existe.', true, 1
where not exists (select 1 from public.payment_accounts);

-- ── Leilões de exemplo ────────────────────────────────────────────────
alter table public.auctions add column if not exists category text;
alter table public.auctions add column if not exists is_featured boolean default false;
alter table public.auctions add column if not exists bid_increment numeric default 1000;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'auction_bids_perfil') then
    alter table public.auction_bids add constraint auction_bids_perfil foreign key (user_id) references public.profiles(id) on delete cascade;
  end if;
end $$;

create or replace function public.close_expired_auctions()
returns void language sql security definer set search_path = '' as $$
  update public.auctions set status = 'finished' where status = 'active' and ends_at < now()
$$;

drop policy if exists provas_criar on public.auction_bid_proofs;
create policy provas_criar on public.auction_bid_proofs for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists provas_ler on public.auction_bid_proofs;
create policy provas_ler on public.auction_bid_proofs for select to authenticated using (true);
drop policy if exists metodos_ler on public.auction_payment_methods;
create policy metodos_ler on public.auction_payment_methods for select using (true);
insert into public.auction_payment_methods (label, type, is_active)
select 'Conta fictícia (site de teste) — não transferir', 'bank_transfer', true
where not exists (select 1 from public.auction_payment_methods);

insert into storage.buckets (id, name, public) values ('bid-proofs','bid-proofs',false) on conflict (id) do nothing;
drop policy if exists provas_subir on storage.objects;
create policy provas_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'bid-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

insert into public.auctions (title, description, image_url, product_id, seller_id, start_price, starting_price, current_bid, current_price, min_increment, bid_increment, starts_at, ends_at, status, category, is_featured)
select p.title || ' (leilão de exemplo)', 'Leilão de exemplo do site de teste. ' || coalesce(p.description,''),
       coalesce((select url from public.product_media m where m.product_id = p.id and m.is_cover limit 1), p.image_url),
       p.id, p.seller_id, x.base, x.base, x.base, x.base, x.passo, x.passo, now(), now() + x.dura, 'active', x.cat, x.destaque
from (values
  ('%iPhone%', 250000::numeric, 5000::numeric, interval '9 days', 'Electrónicos', true),
  ('%Drone%', 120000::numeric, 2000::numeric, interval '6 days', 'Electrónicos', false),
  ('%Relógio cronógrafo dourado%', 18000::numeric, 1000::numeric, interval '12 days', 'Relógios', false),
  ('%Berbequim%', 60000::numeric, 2000::numeric, interval '15 days', 'Ferramentas', false)
) x(padrao, base, passo, dura, cat, destaque)
cross join lateral (select * from public.products where title ilike x.padrao and is_active order by created_at limit 1) p
where not exists (select 1 from public.auctions);

-- ── Promoção de exemplo ───────────────────────────────────────────────
update public.products set promotion_ends_at = now() + interval '20 days'
where discount_percent > 0 and promotion_ends_at is null;
