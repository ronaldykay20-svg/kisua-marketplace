-- Importar lojas, parte 4 (só base de teste): separadores da loja de origem,
-- aviso à gestão quando se vende um produto importado e lista «Compras a fazer».

alter table public.produtos_importados add column if not exists seccao text;
alter table public.products add column if not exists store_section text;
create index if not exists zg_variantes_produto on public.product_variants (product_id, parent_id);
create index if not exists zg_media_produto on public.product_media (product_id);

create or replace function public.zg_aplicar_importado(p_item uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.produtos_importados;
  l public.lojas_importadas;
  v_produto uuid;
  v_ativo boolean;
  v_preco numeric;
  v_titulo text;
  v_desc text;
  v_cat uuid;
  v_stock integer;
begin
  select * into r from public.produtos_importados where id = p_item;
  if not found then return; end if;
  select * into l from public.lojas_importadas where id = r.loja_id;
  if l.seller_id is null then return; end if;

  v_produto := r.product_id;
  v_ativo := r.escolhido and r.disponivel and not r.removido and l.publicada;
  if v_produto is null and not v_ativo then return; end if;

  v_preco := coalesce(
    r.preco_meu,
    -- Com tamanhos, o preço do cartão é o da opção mais barata que há.
    (select public.zg_preco_importado(coalesce(min((e->>'preco')::numeric) filter (where (e->>'disp')::boolean), min((e->>'preco')::numeric)), l.cambio, l.margem)
       from jsonb_array_elements(r.variantes) e having count(*) > 0),
    public.zg_preco_importado(r.preco_origem, l.cambio, l.margem));
  v_stock := case when jsonb_array_length(r.variantes) = 0 then l.unidades
                  else l.unidades * (select count(*) from jsonb_array_elements(r.variantes) e where (e->>'disp')::boolean) end;
  v_titulo := coalesce(nullif(trim(r.titulo_meu), ''), r.titulo);
  v_desc := coalesce(nullif(trim(r.descricao_minha), ''), r.descricao);
  v_cat := coalesce(r.categoria_minha, l.category_id, r.categoria_auto);

  if v_produto is null then
    insert into public.products (seller_id, category_id, title, description, price, currency, stock, image_url, slug, is_active, store_section)
    values (l.seller_id, v_cat, v_titulo, v_desc, v_preco, 'AOA', v_stock, coalesce(r.miniatura, r.imagens[1]),
            trim(both '-' from regexp_replace(lower(v_titulo), '[^a-z0-9]+', '-', 'g')) || '-' || left(r.id::text, 6), true, r.seccao)
    returning id into v_produto;
    update public.produtos_importados set product_id = v_produto where id = r.id;
  else
    update public.products set category_id = coalesce(v_cat, category_id), title = v_titulo, description = v_desc,
      price = v_preco, stock = case when v_ativo then v_stock else 0 end,
      image_url = coalesce(r.miniatura, r.imagens[1]), is_active = v_ativo, store_section = r.seccao, updated_at = now()
    where id = v_produto;
  end if;

  if (select array_agg(url order by sort_order) from public.product_media where product_id = v_produto and type = 'image')
     is distinct from nullif(r.imagens, '{}') then
    delete from public.product_media where product_id = v_produto and type = 'image';
    insert into public.product_media (product_id, url, thumb_url, type, is_cover, sort_order)
    select v_produto, u.url, case when u.i = 1 then coalesce(r.miniatura, u.url) else u.url end, 'image', u.i = 1, u.i
    from unnest(r.imagens) with ordinality as u(url, i);
  end if;

  perform public.zg_variantes_importado(r.id, v_produto, v_ativo, v_preco);
end $$;

-- Guarda de uma vez o separador de cada produto ({ referência: nome }).
create or replace function public.zg_guardar_seccoes(p_loja uuid, p_mapa jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Sem permissão'; end if;
  update public.produtos_importados set seccao = p_mapa->>ref_origem
  where loja_id = p_loja and seccao is distinct from p_mapa->>ref_origem;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.zg_guardar_seccoes(uuid, jsonb) from public, anon;
grant execute on function public.zg_guardar_seccoes(uuid, jsonb) to authenticated;

-- Um aviso por pedido e por loja de origem, para quem tem de ir comprar.
create or replace function public.zg_avisar_compra_importada()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, message, link_url)
  select u.user_id, 'pendente', 'Comprar na loja ' || c.loja,
         left('Pedido ' || c.numero || ': ' || c.artigos, 400) || '. Toca para ver o link e comprar.', '/admin?aba=compras'
  from (
    select l.nome as loja, coalesce(o.order_number, '') as numero,
           string_agg(n.quantity || ' × ' || n.title || coalesce(' (' || nullif(n.variant_info, '') || ')', ''), '; ' order by n.title) as artigos
    from novos n
    join public.produtos_importados p on p.product_id = n.product_id
    join public.lojas_importadas l on l.id = p.loja_id
    join public.orders o on o.id = n.order_id
    group by l.id, l.nome, o.order_number
  ) c
  cross join (select distinct user_id from public.user_roles where role::text in ('admin', 'operacoes')) u;
  return null;
end $$;
create or replace trigger zg_avisar_compra after insert on public.order_items
  referencing new table as novos for each statement execute function public.zg_avisar_compra_importada();

create or replace function public.zg_avisar_compra_cancelada()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status or new.status::text <> 'cancelled' then return new; end if;
  insert into public.notifications (user_id, type, title, message, link_url)
  select u.user_id, 'pendente', 'Pedido cancelado: ' || c.loja,
         'O pedido ' || coalesce(new.order_number, '') || ' foi cancelado. Não compres os artigos dele.', '/admin?aba=compras'
  from (
    select distinct l.nome as loja from public.order_items i
    join public.produtos_importados p on p.product_id = i.product_id
    join public.lojas_importadas l on l.id = p.loja_id
    where i.order_id = new.id
  ) c
  cross join (select distinct user_id from public.user_roles where role::text in ('admin', 'operacoes')) u;
  return new;
end $$;
create or replace trigger zg_avisar_compra_cancelada after update of status on public.orders
  for each row execute function public.zg_avisar_compra_cancelada();
revoke execute on function public.zg_avisar_compra_importada(), public.zg_avisar_compra_cancelada() from public, anon, authenticated;

-- O que já se foi comprar na loja de origem.
create table if not exists public.compras_origem (
  order_item_id uuid primary key references public.order_items(id) on delete cascade,
  comprado_em timestamptz not null default now(),
  comprado_por uuid not null default auth.uid()
);
alter table public.compras_origem enable row level security;
create policy compras_equipa on public.compras_origem for all to authenticated
  using (public.zg_equipa('admin', 'operacoes')) with check (public.zg_equipa('admin', 'operacoes'));

create or replace function public.zg_compras_importadas()
returns table (item_id uuid, pedido text, feito_em timestamptz, estado text, pagamento text, pago boolean, cidade text, loja text,
               titulo text, opcao text, quantidade integer, preco_venda numeric, preco_loja numeric, link text, imagem text, comprado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.zg_equipa('admin', 'operacoes') then raise exception 'Sem permissão'; end if;
  return query
  select i.id, o.order_number::text, o.created_at::timestamptz, o.status::text, o.payment_method::text, coalesce(o.payment_verified, false),
         o.shipping_city::text, l.nome::text, i.title::text, i.variant_info::text, i.quantity::integer, i.unit_price::numeric,
         (coalesce((
            select (e->>'preco')::numeric from jsonb_array_elements(p.variantes) e
            left join public.product_variants f on f.id = i.variant_id
            left join public.product_variants m on m.id = f.parent_id
            where (m.id is not null and e->>'v1' = m.value and e->>'v2' = f.value)
               or (m.id is null and e->>'v1' = f.value and coalesce(e->>'v2', '') = '')
            limit 1), p.preco_origem) * l.cambio)::numeric,
         p.link_origem::text, coalesce(p.miniatura, p.imagens[1])::text, c.comprado_em
  from public.order_items i
  join public.produtos_importados p on p.product_id = i.product_id
  join public.lojas_importadas l on l.id = p.loja_id
  join public.orders o on o.id = i.order_id
  left join public.compras_origem c on c.order_item_id = i.id
  order by (c.comprado_em is not null), o.created_at desc
  limit 300;
end $$;
revoke execute on function public.zg_compras_importadas() from public, anon;
grant execute on function public.zg_compras_importadas() to authenticated;
