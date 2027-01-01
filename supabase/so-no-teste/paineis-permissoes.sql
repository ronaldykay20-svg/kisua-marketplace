-- SÓ PARA O SITE DE TESTE (projecto Supabase 'Zangu Teste'). Não correr no site real sem rever.
-- Campos em falta e permissões para cada painel gravar só o que é seu (2027-01-01).

-- ============ 1. Campos, tabela e ligações em falta ============
alter table public.products
  add column if not exists is_sponsored boolean default false,
  add column if not exists volume_m3 numeric,
  add column if not exists interprovincial_available boolean default false;
alter table public.auctions add column if not exists starting_bid numeric default 0;
alter table public.orders add column if not exists delivered_at timestamptz, add column if not exists cancelled_at timestamptz;
alter table public.order_items add column if not exists company_id uuid references public.companies(id) on delete set null;
update public.order_items i set company_id = p.company_id from public.products p where p.id = i.product_id and i.company_id is distinct from p.company_id;
alter table public.suppliers add column if not exists rating numeric;
alter table public.supplier_products
  add column if not exists description text, add column if not exists category text,
  add column if not exists suggested_price numeric, add column if not exists min_price numeric,
  add column if not exists sku text, add column if not exists weight_kg numeric,
  add column if not exists length_cm numeric, add column if not exists width_cm numeric,
  add column if not exists height_cm numeric, add column if not exists volume_m3 numeric;
alter table public.seller_applications
  add column if not exists type text, add column if not exists description text,
  add column if not exists email text, add column if not exists whatsapp text,
  add column if not exists website text, add column if not exists address text,
  add column if not exists province_id uuid, add column if not exists municipality_id uuid,
  add column if not exists logo_url text, add column if not exists cover_url text,
  add column if not exists is_legalized boolean default false, add column if not exists bi_url text,
  add column if not exists nif_url text, add column if not exists alvara_url text,
  add column if not exists payment_type text, add column if not exists iban text,
  add column if not exists payment_holder text;
alter table public.seller_freight_config
  add column if not exists freight_mode text default 'admin', add column if not exists custom_default_price_kwz numeric,
  add column if not exists pickup_address text, add column if not exists pickup_province_id uuid,
  add column if not exists pickup_municipality_id uuid, add column if not exists public_note text,
  add column if not exists is_active boolean default true;
alter table public.seller_freight_zones
  add column if not exists origin_province_id uuid, add column if not exists origin_municipality_id uuid,
  add column if not exists dest_province_id uuid, add column if not exists dest_municipality_id uuid,
  add column if not exists price_kwz numeric default 0, add column if not exists has_express boolean default false,
  add column if not exists express_price_kwz numeric, add column if not exists standard_days_min numeric default 1,
  add column if not exists standard_days_max numeric default 5, add column if not exists express_days_min numeric,
  add column if not exists express_days_max numeric, add column if not exists notes text,
  add column if not exists measure_type text, add column if not exists pricing_model text default 'fixed',
  add column if not exists base_price_kwz numeric, add column if not exists price_per_kg numeric,
  add column if not exists price_per_m3 numeric, add column if not exists max_weight_kg numeric,
  add column if not exists max_volume_m3 numeric, add column if not exists max_length_cm numeric,
  add column if not exists max_width_cm numeric, add column if not exists max_height_cm numeric,
  add column if not exists is_auto_expanded boolean default false, add column if not exists parent_zone_id uuid,
  add column if not exists expand_all_dest_municipalities boolean default false;
alter table public.seller_freight_zone_tiers
  add column if not exists measure_type text, add column if not exists min_value numeric,
  add column if not exists max_value numeric, add column if not exists price_kwz numeric,
  add column if not exists express_price_kwz numeric;
create table if not exists public.seller_freight_zone_dest_municipalities (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.seller_freight_zones(id) on delete cascade,
  municipality_id uuid not null
);
alter table public.seller_freight_zone_dest_municipalities enable row level security;
alter table public.seller_freight_zones add constraint seller_freight_zones_seller_fk foreign key (seller_id) references public.sellers(id) on delete cascade;
alter table public.seller_freight_config add constraint seller_freight_config_seller_fk foreign key (seller_id) references public.sellers(id) on delete cascade;
alter table public.seller_freight_zone_tiers add constraint seller_freight_zone_tiers_zone_fk foreign key (zone_id) references public.seller_freight_zones(id) on delete cascade;
alter table public.dropship_store_products add constraint dsp_store_fk foreign key (store_id) references public.dropship_stores(id) on delete cascade;
alter table public.dropship_store_products add constraint dsp_product_fk foreign key (product_id) references public.products(id) on delete set null;
alter table public.payout_requests add constraint payout_supplier_fk foreign key (supplier_id) references public.suppliers(id) on delete cascade;
alter table public.payout_requests add constraint payout_store_fk foreign key (dropship_store_id) references public.dropship_stores(id) on delete cascade;
alter table public.advertisements add constraint advertisements_company_fk foreign key (company_id) references public.companies(id) on delete set null;
alter table public.advertisements add constraint advertisements_product_fk foreign key (product_id) references public.products(id) on delete set null;
alter table public.advertisements add constraint advertisements_seller_fk foreign key (seller_id) references public.sellers(id) on delete set null;

-- o item do pedido passa a guardar também a empresa
create or replace function public.teste_preco_do_item() returns trigger language plpgsql security definer set search_path to '' as $f$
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
  new.company_id := p.company_id;
  new.status := 'pending';
  return new;
end $f$;

-- ============ 2. Perguntas "isto é meu?" ============
create or replace function public.zg_equipa(variadic p text[]) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = any(p)) $f$;
create or replace function public.zg_meu_vendedor(p_seller uuid, p_activo boolean default true) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.sellers s where s.id = p_seller and s.user_id = auth.uid() and (not p_activo or coalesce(s.is_active,false))) $f$;
create or replace function public.zg_empresa(p_company uuid, p_papeis text[] default null) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.company_members m where m.company_id = p_company and m.user_id = auth.uid() and (p_papeis is null or m.role::text = any(p_papeis))) $f$;
create or replace function public.zg_meu_fornecedor(p_supplier uuid, p_aprovado boolean default true) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.suppliers s where s.id = p_supplier and s.user_id = auth.uid() and (not p_aprovado or s.status = 'approved')) $f$;
create or replace function public.zg_minha_loja(p_store uuid, p_activa boolean default true) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.dropship_stores d where d.id = p_store and d.user_id = auth.uid() and (not p_activa or d.status = 'active')) $f$;
create or replace function public.zg_dono_produto(p_seller uuid, p_company uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select (p_seller is not null and public.zg_meu_vendedor(p_seller) and (p_company is null or public.zg_empresa(p_company)))
      or (p_seller is null and p_company is not null and public.zg_empresa(p_company)) $f$;
create or replace function public.zg_gere_produto(p_product uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.products p where p.id = p_product and public.zg_dono_produto(p.seller_id, p.company_id)) $f$;
create or replace function public.zg_item_meu(p_seller uuid, p_company uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select coalesce(public.zg_meu_vendedor(p_seller, false), false) or (p_company is not null and public.zg_empresa(p_company)) $f$;
create or replace function public.zg_pedido_meu(p_order uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order and public.zg_item_meu(p.seller_id, p.company_id)) $f$;
create or replace function public.zg_pedido_so_meu(p_order uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select public.zg_pedido_meu(p_order) and not exists (select 1 from public.order_items i left join public.products p on p.id = i.product_id where i.order_id = p_order and not public.zg_item_meu(p.seller_id, p.company_id)) $f$;
create or replace function public.zg_fornecimento_meu(p_product uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.products p join public.supplier_products sp on sp.id = p.supplier_product_id join public.suppliers s on s.id = sp.supplier_id where p.id = p_product and s.user_id = auth.uid() and s.status = 'approved') $f$;
create or replace function public.zg_pedido_fornecimento(p_order uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.order_items i where i.order_id = p_order and public.zg_fornecimento_meu(i.product_id)) $f$;
create or replace function public.zg_posso_avisar(p_user uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.orders o where o.user_id = p_user and public.zg_pedido_meu(o.id)) $f$;

-- ============ 3. Regras de quem pode gravar ============
create policy zg_dono on public.products for all to authenticated using (public.zg_dono_produto(seller_id, company_id));
create policy zg_parceiros on public.products for all to authenticated using (public.zg_equipa('parceiros'));
create policy zg_moderador on public.products for update to authenticated using (public.zg_equipa('moderator'));
create policy zg_logistica on public.products for update to authenticated using (public.zg_equipa('logistica'));
create policy zg_dono on public.product_media for all to authenticated using (public.zg_gere_produto(product_id) or public.zg_equipa('parceiros'));
create policy zg_dono on public.product_variants for all to authenticated using (public.zg_gere_produto(product_id) or public.zg_equipa('parceiros'));

create policy zg_dono on public.companies for update to authenticated using (public.zg_empresa(id, array['owner']));
create policy zg_parceiros on public.companies for all to authenticated using (public.zg_equipa('parceiros'));
alter policy proprio_escrever on public.company_members using (auth.uid() = user_id) with check (false);
create policy zg_gere on public.company_members for all to authenticated
  using (public.zg_empresa(company_id, array['owner']) or (public.zg_empresa(company_id, array['manager']) and role::text <> 'owner') or public.zg_equipa('parceiros'));
create policy zg_colegas on public.company_members for select to authenticated using (public.zg_empresa(company_id));

create policy zg_parceiros on public.sellers for all to authenticated using (public.zg_equipa('parceiros'));
create policy zg_moderador_muda on public.sellers for update to authenticated using (public.zg_equipa('moderator'));
create policy zg_moderador_cria on public.sellers for insert to authenticated with check (public.zg_equipa('moderator'));
create policy zg_parceiros on public.seller_applications for all to authenticated using (public.zg_equipa('parceiros','moderator'));
create policy zg_parceiros on public.suppliers for all to authenticated using (public.zg_equipa('parceiros'));
create policy zg_parceiros on public.dropship_stores for all to authenticated using (public.zg_equipa('parceiros'));
create policy zg_parceiros on public.categories for all to authenticated using (public.zg_equipa('parceiros'));

create policy zg_dono on public.seller_stories for all to authenticated using (public.zg_meu_vendedor(seller_id) or public.zg_equipa('admin','moderator'));
create policy zg_dono on public.releases for all to authenticated using (public.zg_meu_vendedor(seller_id) or public.zg_equipa('admin','moderator'));
create policy zg_dono on public.seller_freight_config for all to authenticated using (public.zg_meu_vendedor(seller_id, false) or public.zg_equipa('admin','logistica'));
create policy zg_ler on public.seller_freight_config for select using (true);
create policy zg_dono on public.seller_freight_zones for all to authenticated using (public.zg_meu_vendedor(seller_id, false) or public.zg_equipa('admin','logistica'));
create policy zg_ler on public.seller_freight_zones for select using (true);
create policy zg_dono on public.seller_freight_zone_tiers for all to authenticated
  using (exists (select 1 from public.seller_freight_zones z where z.id = zone_id and (public.zg_meu_vendedor(z.seller_id, false) or public.zg_equipa('admin','logistica'))));
create policy zg_ler on public.seller_freight_zone_tiers for select using (true);
create policy zg_dono on public.seller_freight_zone_dest_municipalities for all to authenticated
  using (exists (select 1 from public.seller_freight_zones z where z.id = zone_id and (public.zg_meu_vendedor(z.seller_id, false) or public.zg_equipa('admin','logistica'))));
create policy zg_ler on public.seller_freight_zone_dest_municipalities for select using (true);

create policy zg_dono_ou_parceiros on public.dropship_store_products for all to authenticated
  using (public.zg_minha_loja(store_id, false) or public.zg_equipa('admin','parceiros'))
  with check (public.zg_minha_loja(store_id, true) or public.zg_equipa('admin','parceiros'));
create policy zg_dono on public.supplier_products for all to authenticated using (public.zg_meu_fornecedor(supplier_id) or public.zg_equipa('parceiros'));

alter policy so_autenticados on public.payout_requests
  using (public.zg_meu_fornecedor(supplier_id, false) or public.zg_minha_loja(dropship_store_id, false) or public.zg_equipa('admin','financeiro','parceiros'));
create policy zg_pedir on public.payout_requests for insert to authenticated with check (
  status = 'pending' and amount > 0 and (
    (beneficiary_type = 'supplier' and dropship_store_id is null and public.zg_meu_fornecedor(supplier_id))
    or (beneficiary_type = 'dropshipper' and supplier_id is null and public.zg_minha_loja(dropship_store_id))));
create policy zg_equipa_gere on public.payout_requests for all to authenticated using (public.zg_equipa('admin','financeiro','parceiros'));

create policy zg_dono on public.coupons for all to authenticated using (
  (scope = 'seller' and public.zg_meu_vendedor(owner_id))
  or (scope = 'company' and public.zg_empresa(owner_id, array['owner','manager']))
  or (scope = 'dropship_store' and public.zg_minha_loja(owner_id))
  or public.zg_equipa('marketing'));
create policy zg_dono on public.auctions for all to authenticated using (public.zg_meu_vendedor(seller_id) or public.zg_equipa('marketing'));

create policy zg_vendedor_le on public.orders for select to authenticated using (public.zg_pedido_meu(id));
create policy zg_vendedor_muda on public.orders for update to authenticated using (public.zg_pedido_meu(id));
create policy zg_fornecedor_le on public.orders for select to authenticated using (payment_verified and public.zg_pedido_fornecimento(id));
create policy zg_equipa_le on public.orders for select to authenticated using (public.zg_equipa('financeiro','operacoes'));
create policy zg_financeiro_muda on public.orders for update to authenticated using (public.zg_equipa('financeiro'));
create policy zg_empresa_le on public.order_items for select to authenticated using (public.zg_gere_produto(product_id));
create policy zg_fornecedor_le on public.order_items for select to authenticated using (public.zg_fornecimento_meu(product_id));
create policy zg_fornecedor_muda on public.order_items for update to authenticated using (public.zg_fornecimento_meu(product_id));
create policy zg_equipa_le on public.order_items for select to authenticated using (public.zg_equipa('financeiro','operacoes'));
create policy zg_participantes_le on public.order_tracking for select to authenticated using (public.zg_pedido_meu(order_id) or public.zg_equipa('financeiro','operacoes'));
create policy zg_regista on public.order_tracking for insert to authenticated with check (created_by = auth.uid() and (public.zg_pedido_so_meu(order_id) or public.zg_equipa('financeiro','operacoes')));
create policy zg_avisar on public.notifications for insert to authenticated with check (public.zg_posso_avisar(user_id) or public.zg_equipa('financeiro','parceiros','operacoes'));

create policy zg_logistica on public.freight_settings for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_zones for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_zone_tiers for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_zone_dest_municipalities for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_companies for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_company_rates for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_logistica on public.freight_material_types for all to authenticated using (public.zg_equipa('logistica'));
create policy zg_marketing on public.banners for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.home_banners for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.ads for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.advertisements for all to authenticated using (public.zg_equipa('admin','marketing'));
create policy zg_marketing on public.auction_bids for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.auction_bid_proofs for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.auction_hero_image for all to authenticated using (public.zg_equipa('marketing'));
create policy zg_marketing on public.auction_payment_methods for all to authenticated using (public.zg_equipa('marketing'));

-- ============ 4. Campos que o próprio não pode mexer ============
create or replace function public.zg_copiar(base anyelement, origem anyelement, cols text[]) returns anyelement language sql immutable as $f$
  select jsonb_populate_record(base, coalesce((select jsonb_object_agg(k, to_jsonb(origem)->k) from unnest(cols) k where to_jsonb(origem) ? k), '{}'::jsonb)) $f$;

create or replace function public.zg_proteger_vendedor() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','parceiros') then return new; end if;
  if tg_op = 'INSERT' then
    if public.zg_equipa('moderator') then return new; end if;
    new := jsonb_populate_record(new, '{"is_verified":false,"is_featured":false,"featured_order":0,"followers_count":0,"total_sales":0,"total_reviews":0,"rating":0,"visits_count":0,"cod_enabled":false,"company_id":null}'::jsonb);
    new.is_active := coalesce(new.is_active,false) and exists (select 1 from public.dropship_stores d where d.user_id = auth.uid() and d.status = 'active');
    return new;
  end if;
  if public.zg_equipa('moderator') and old.user_id is distinct from auth.uid() then
    return public.zg_copiar(old, new, array['is_verified','updated_at']);
  end if;
  return public.zg_copiar(new, old, array['id','user_id','company_id','is_active','is_verified','is_featured','featured_order','followers_count','total_sales','total_reviews','rating','visits_count','cod_enabled','created_at']);
end $f$;
create or replace trigger zg_proteger before insert or update on public.sellers for each row execute function public.zg_proteger_vendedor();

create or replace function public.zg_proteger_empresa() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','parceiros') then return new; end if;
  return public.zg_copiar(new, old, array['id','created_by','is_active','is_verified','is_featured','featured_order','followers_count','total_sales','total_reviews','rating','visits_count','verified_at','cod_enabled','created_at']);
end $f$;
create or replace trigger zg_proteger before update on public.companies for each row execute function public.zg_proteger_empresa();

create or replace function public.zg_proteger_candidatura() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','parceiros') then return new; end if;
  if tg_op = 'INSERT' then
    return jsonb_populate_record(new, jsonb_build_object('status','pending','is_verified',false,'cod_enabled',false,'rating',null,'reviewed_by',null,'reviewed_at',null));
  end if;
  if tg_table_name = 'seller_applications' and public.zg_equipa('moderator') then return new; end if;
  return public.zg_copiar(new, old, array['id','user_id','status','is_verified','cod_enabled','rating','reviewed_by','reviewed_at','created_at']);
end $f$;
create or replace trigger zg_proteger before insert or update on public.suppliers for each row execute function public.zg_proteger_candidatura();
create or replace trigger zg_proteger before insert or update on public.dropship_stores for each row execute function public.zg_proteger_candidatura();
create or replace trigger zg_proteger before insert or update on public.seller_applications for each row execute function public.zg_proteger_candidatura();

create or replace function public.zg_proteger_produto() returns trigger language plpgsql set search_path = public as $f$
declare cols text[] := array['updated_at'];
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','parceiros') then return new; end if;
  if tg_op = 'INSERT' then
    return jsonb_populate_record(new, '{"is_featured":false,"sales_count":0,"rating":0,"total_reviews":0,"views_count":0}'::jsonb);
  end if;
  if public.zg_dono_produto(old.seller_id, old.company_id) then
    cols := array['id','sales_count','rating','total_reviews','views_count','created_at'];
    if not public.zg_equipa('moderator') then cols := cols || array['is_featured']; end if;
    return public.zg_copiar(new, old, cols);
  end if;
  if public.zg_equipa('moderator') then cols := cols || array['is_active','is_featured']; end if;
  if public.zg_equipa('logistica') then cols := cols || array['free_shipping','free_shipping_scope','free_shipping_province_id','free_shipping_municipality_ids']; end if;
  return public.zg_copiar(old, new, cols);
end $f$;
create or replace trigger zg_proteger before insert or update on public.products for each row execute function public.zg_proteger_produto();

create or replace function public.zg_proteger_fornecido() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','parceiros') then return new; end if;
  if tg_op = 'INSERT' then new.total_sold := 0; return new; end if;
  return public.zg_copiar(new, old, array['id','supplier_id','total_sold','created_at']);
end $f$;
create or replace trigger zg_proteger before insert or update on public.supplier_products for each row execute function public.zg_proteger_fornecido();

create or replace function public.zg_proteger_cupao() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','marketing') then return new; end if;
  if exists (select 1 from public.coupons c where upper(c.code) = upper(new.code) and c.id is distinct from new.id) then
    raise exception 'Já existe um cupão com esse código. Escolhe outro.';
  end if;
  if tg_op = 'INSERT' then new.times_used := 0; new.created_by := auth.uid(); return new; end if;
  return public.zg_copiar(new, old, array['id','times_used','created_by','created_at']);
end $f$;
create or replace trigger zg_proteger before insert or update on public.coupons for each row execute function public.zg_proteger_cupao();

create or replace function public.zg_proteger_leilao() returns trigger language plpgsql set search_path = public as $f$
begin
  if tg_op = 'INSERT' then
    new.starting_price := coalesce(nullif(new.starting_price,0), new.starting_bid, 0);
    new.start_price := coalesce(nullif(new.start_price,0), new.starting_bid, 0);
    new.min_increment := coalesce(nullif(new.min_increment,0), new.bid_increment, 0);
    if current_user in ('authenticated','anon') and not public.zg_equipa('admin','marketing') then
      new.is_featured := false; new.total_bids := 0; new.participants_count := 0;
      new.current_bid := coalesce(new.starting_bid,0); new.current_price := coalesce(new.starting_bid,0);
    end if;
    return new;
  end if;
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin','marketing') then return new; end if;
  return public.zg_copiar(new, old, array['id','seller_id','current_bid','current_price','total_bids','participants_count','is_featured','starting_bid','starting_price','start_price','created_at']);
end $f$;
create or replace trigger zg_proteger before insert or update on public.auctions for each row execute function public.zg_proteger_leilao();

create or replace function public.zg_proteger_pedido() returns trigger language plpgsql set search_path = public as $f$
declare permitido text[] := array['updated_at'];
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin') then return new; end if;
  if public.zg_equipa('financeiro') then
    permitido := permitido || array['payment_verified','payment_rejection_reason','payment_reviewed_by','payment_reviewed_at','status','cancelled_at'];
  end if;
  if public.zg_pedido_meu(old.id) then
    if new.status is distinct from old.status and not public.zg_equipa('financeiro') then
      if not public.zg_pedido_so_meu(old.id) then raise exception 'Não podes mudar o estado deste pedido (tem artigos de outros vendedores ou a tua conta só pode ver). Pede à administração.'; end if;
      if new.status not in ('confirmed','shipped','delivered','cancelled') then raise exception 'Estado de pedido inválido.'; end if;
    end if;
    permitido := permitido || array['status','delivered_at','tracking_code'];
  end if;
  if old.user_id = auth.uid() then permitido := permitido || array['payment_proof_url','payment_rejection_reason','notes']; end if;
  return public.zg_copiar(old, new, permitido);
end $f$;
create or replace trigger zg_proteger before update on public.orders for each row execute function public.zg_proteger_pedido();

create or replace function public.zg_proteger_item() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user not in ('authenticated','anon') or public.zg_equipa('admin') then return new; end if;
  return public.zg_copiar(old, new, array['supplier_status']);
end $f$;
create or replace trigger zg_proteger before update on public.order_items for each row execute function public.zg_proteger_item();

-- ============ 5. Sem histórico nem aviso em duplicado ============
create or replace function public.zg_juntar_historico(p_order uuid, p_status text, p_note text) returns boolean language plpgsql security definer set search_path = public as $f$
declare alvo uuid;
begin
  if not (public.zg_pedido_meu(p_order) or public.zg_equipa('admin','financeiro')) then return false; end if;
  select id into alvo from public.order_tracking where order_id = p_order and status = p_status and created_by = auth.uid() and note is null and created_at > now() - interval '30 seconds' order by created_at desc limit 1;
  if alvo is null then return false; end if;
  update public.order_tracking set note = p_note where id = alvo;
  return true;
end $f$;
create or replace function public.zg_sem_historico_repetido() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user = 'authenticated' and public.zg_juntar_historico(new.order_id, new.status, new.note) then return null; end if;
  return new;
end $f$;
create or replace trigger zg_sem_repetir before insert on public.order_tracking for each row execute function public.zg_sem_historico_repetido();

create or replace function public.zg_juntar_aviso(p_user uuid, p_link text, p_title text, p_message text) returns boolean language plpgsql security definer set search_path = public as $f$
declare alvo uuid;
begin
  if not (public.zg_posso_avisar(p_user) or public.zg_equipa('admin','financeiro')) then return false; end if;
  select id into alvo from public.notifications where user_id = p_user and link_url = p_link and title = 'Pedido actualizado' and created_at > now() - interval '30 seconds' order by created_at desc limit 1;
  if alvo is null then return false; end if;
  update public.notifications set title = p_title, message = p_message where id = alvo;
  return true;
end $f$;
create or replace function public.zg_sem_aviso_repetido() returns trigger language plpgsql set search_path = public as $f$
begin
  if current_user = 'authenticated' and new.type = 'order' and new.link_url like '/pedido/%'
     and public.zg_juntar_aviso(new.user_id, new.link_url, new.title, new.message) then return null; end if;
  return new;
end $f$;
create or replace trigger zg_sem_repetir before insert on public.notifications for each row execute function public.zg_sem_aviso_repetido();

-- ============ 6. Avisar a equipa de novos pedidos ============
create or replace function public.zg_avisar_admins() returns trigger language plpgsql security definer set search_path = public as $f$
declare titulo text; destino text;
begin
  if public.has_role(auth.uid(), 'admin') then return new; end if;
  if tg_table_name = 'payout_requests' then titulo := 'Novo pedido de pagamento'; destino := '/admin?tab=fornecedores';
  elsif tg_table_name = 'suppliers' then titulo := 'Novo fornecedor por aprovar'; destino := '/admin?tab=fornecedores';
  elsif tg_table_name = 'dropship_stores' then titulo := 'Novo afiliado por aprovar'; destino := '/admin?tab=fornecedores';
  else titulo := 'Nova candidatura de vendedor'; destino := '/admin?tab=pedidos'; end if;
  insert into public.notifications (user_id, type, title, message, link_url)
  select r.user_id, 'pendente', titulo, 'Abre o painel para ver e decidir.', destino from public.user_roles r where r.role::text = 'admin';
  return new;
end $f$;
create or replace trigger zg_avisar after insert on public.payout_requests for each row execute function public.zg_avisar_admins();
create or replace trigger zg_avisar after insert on public.suppliers for each row execute function public.zg_avisar_admins();
create or replace trigger zg_avisar after insert on public.dropship_stores for each row execute function public.zg_avisar_admins();
create or replace trigger zg_avisar after insert on public.seller_applications for each row execute function public.zg_avisar_admins();

-- ============ 7. Cupão de loja só desconta nos artigos dessa loja ============
create or replace function public.redeem_coupon(p_code text, p_eligible_subtotal numeric, p_order_id uuid default null::uuid) returns jsonb language plpgsql security definer set search_path to '' as $f$
declare v jsonb; c public.coupons; base numeric; desconto numeric; o public.orders; elegivel numeric;
begin
  if auth.uid() is null then return jsonb_build_object('success',false,'reason','not_authenticated'); end if;
  v := public.validate_coupon(p_code);
  if not (v->>'valid')::boolean then return jsonb_build_object('success',false,'reason',v->>'reason'); end if;
  select * into c from public.coupons where id = (v->>'coupon_id')::uuid;
  select * into o from public.orders where id = p_order_id and user_id = auth.uid() and discount_amount = 0;
  if o.id is null then return jsonb_build_object('success',false,'reason','not_found'); end if;
  base := least(coalesce(p_eligible_subtotal,0), o.subtotal);
  if c.scope in ('seller','company','dropship_store') then
    select coalesce(sum(i.unit_price * i.quantity),0) into elegivel
    from public.order_items i join public.products p on p.id = i.product_id
    where i.order_id = o.id and (
      (c.scope = 'seller' and p.seller_id = c.owner_id)
      or (c.scope = 'company' and p.company_id = c.owner_id)
      or (c.scope = 'dropship_store' and p.seller_id in (select s.id from public.sellers s join public.dropship_stores d on d.user_id = s.user_id where d.id = c.owner_id)));
    base := least(base, elegivel);
    if base <= 0 then return jsonb_build_object('success',false,'reason','not_found'); end if;
  end if;
  if base < coalesce(c.min_purchase_amount,0) then return jsonb_build_object('success',false,'reason','min_purchase'); end if;
  if c.discount_type = 'percent' then desconto := base * c.discount_value / 100; else desconto := c.discount_value; end if;
  if coalesce(c.max_discount_amount,0) > 0 then desconto := least(desconto, c.max_discount_amount); end if;
  desconto := round(least(desconto, base));
  update public.orders set discount_amount = desconto, total = subtotal - desconto + freight_amount, updated_at = now() where id = o.id;
  update public.coupons set times_used = times_used + 1 where id = c.id;
  return jsonb_build_object('success',true,'discount_applied',desconto,'coupon_id',c.id);
end $f$;

-- ============ 8. Marketing vê as estatísticas ============
do $d$
declare r record;
begin
  for r in select oid from pg_proc where pronamespace = 'public'::regnamespace and proname in ('get_analytics_overview','get_page_interactions_overview') loop
    execute replace(pg_get_functiondef(r.oid), 'not public.has_role(auth.uid(), ''admin'')', 'not (public.has_role(auth.uid(), ''admin'') or public.has_role(auth.uid(), ''marketing''))');
  end loop;
end $d$;

-- ============ 9. Pastas de ficheiros ============
insert into storage.buckets (id, name, public) values ('auction-hero','auction-hero',true), ('media','media',true) on conflict (id) do nothing;
create policy zg_ler_extra on storage.objects for select using (bucket_id in ('categories','freight','avatars','auction-hero','media'));
create policy zg_substituir_os_meus on storage.objects for update to authenticated
  using (owner_id = auth.uid()::text and bucket_id in ('products','sellers','banners','ads','videos','categories','freight','auction-hero','media'));
create policy zg_parceiros_categorias on storage.objects for insert to authenticated with check (bucket_id = 'categories' and public.zg_equipa('parceiros'));
create policy zg_logistica_fretes on storage.objects for insert to authenticated with check (bucket_id = 'freight' and public.zg_equipa('logistica'));
create policy zg_marketing_leiloes on storage.objects for insert to authenticated with check (bucket_id = 'auction-hero' and public.zg_equipa('marketing'));
create policy zg_vendedor_media on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (public.zg_equipa('admin') or exists (select 1 from public.sellers s where s.user_id = auth.uid() and s.is_active)));
create policy zg_financeiro_provas on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and public.zg_equipa('financeiro'));

-- avisos da compra
alter table public.notifications add column if not exists image_path text;

create or replace function public.zg_vendeu_me(p_user uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (select 1 from public.orders o join public.order_items i on i.order_id = o.id join public.sellers s on s.id = i.seller_id
                 where o.user_id = auth.uid() and s.user_id = p_user and o.created_at > now() - interval '10 minutes') $f$;
create policy zg_comprador_avisa on public.notifications for insert to authenticated with check (public.zg_vendeu_me(user_id));

create or replace function public.zg_avisar_comprovativo() returns trigger language plpgsql security definer set search_path = public as $f$
begin
  if public.has_role(auth.uid(), 'admin') then return new; end if;
  insert into public.notifications (user_id, type, title, message, link_url)
  select r.user_id, 'payment_proof', 'Comprovativo por aprovar', 'Há um pagamento novo à espera de aprovação.', '/admin?tab=pagamentos' from public.user_roles r where r.role::text in ('admin','financeiro');
  return new;
end $f$;
create or replace trigger zg_avisar_comprovativo after insert on public.orders for each row when (new.payment_proof_url is not null) execute function public.zg_avisar_comprovativo();

-- o "Visualizador" de uma empresa só lê
create or replace function public.zg_dono_produto(p_seller uuid, p_company uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select (p_seller is not null and public.zg_meu_vendedor(p_seller) and (p_company is null or public.zg_empresa(p_company, array['owner','manager','editor'])))
      or (p_seller is null and p_company is not null and public.zg_empresa(p_company, array['owner','manager','editor'])) $f$;
create or replace function public.zg_pedido_so_meu(p_order uuid) returns boolean language sql stable security definer set search_path = public as $f$
  select public.zg_pedido_meu(p_order) and not exists (
    select 1 from public.order_items i left join public.products p on p.id = i.product_id
    where i.order_id = p_order and not (coalesce(public.zg_meu_vendedor(p.seller_id, false), false)
      or (p.company_id is not null and public.zg_empresa(p.company_id, array['owner','manager','editor'])))) $f$;
alter policy zg_empresa_le on public.order_items using (public.zg_item_meu(seller_id, company_id));
