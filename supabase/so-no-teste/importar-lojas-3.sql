-- Importar lojas, parte 3 (só base de teste): tamanhos e cores, escolha de linhas da loja,
-- e o pedido passa a guardar a opção escolhida (e a exigir que se escolha).

alter table public.lojas_importadas
  add column if not exists linhas jsonb not null default '[]',
  add column if not exists filtro text;
alter table public.produtos_importados
  add column if not exists variantes jsonb not null default '[]';

-- Acerta as variantes de um produto com o que a loja tem. Mantém os mesmos registos
-- (os carrinhos apontam para eles); o que desapareceu fica desligado, não se apaga.
create or replace function public.zg_variantes_importado(p_item uuid, p_produto uuid, p_ativo boolean, p_base numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.produtos_importados;
  l public.lojas_importadas;
  pai record;
  f record;
  v_pai uuid;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_preco numeric;
  n integer := 0;
begin
  select * into r from public.produtos_importados where id = p_item;
  select * into l from public.lojas_importadas where id = r.loja_id;

  for pai in
    select x.e->>'t1' as tipo, x.e->>'v1' as valor, min(x.i) as ordem,
           (array_agg(x.e->>'img' order by x.i) filter (where x.e->>'img' is not null))[1] as img,
           bool_or(coalesce(x.e->>'v2', '') <> '') as tem_filhos,
           bool_or((x.e->>'disp')::boolean) as disp,
           min((x.e->>'preco')::numeric) as preco
    from jsonb_array_elements(r.variantes) with ordinality as x(e, i)
    group by 1, 2 order by 3
  loop
    n := n + 1;
    v_preco := case when r.preco_meu is null and not pai.tem_filhos
                    then nullif(public.zg_preco_importado(pai.preco, l.cambio, l.margem), p_base) end;
    select id into v_pai from public.product_variants
      where product_id = p_produto and parent_id is null and variant_type = pai.tipo and value = pai.valor limit 1;
    if v_pai is null then
      insert into public.product_variants (product_id, variant_type, name, value) values (p_produto, pai.tipo, pai.valor, pai.valor)
      returning id into v_pai;
    end if;
    update public.product_variants set
      name = pai.valor, image_url = pai.img, sort_order = n, is_active = true, price_override = v_preco,
      stock = case when not (pai.disp and p_ativo) then 0 when pai.tem_filhos then null else l.unidades end
    where id = v_pai;
    v_ids := v_ids || v_pai;

    for f in
      select x.e->>'t2' as tipo, x.e->>'v2' as valor, x.i as ordem, (x.e->>'disp')::boolean as disp, (x.e->>'preco')::numeric as preco
      from jsonb_array_elements(r.variantes) with ordinality as x(e, i)
      where x.e->>'t1' = pai.tipo and x.e->>'v1' = pai.valor and coalesce(x.e->>'v2', '') <> '' order by x.i
    loop
      v_preco := case when r.preco_meu is null then nullif(public.zg_preco_importado(f.preco, l.cambio, l.margem), p_base) end;
      select id into v_id from public.product_variants
        where product_id = p_produto and parent_id = v_pai and variant_type = f.tipo and value = f.valor limit 1;
      if v_id is null then
        insert into public.product_variants (product_id, parent_id, variant_type, name, value) values (p_produto, v_pai, f.tipo, f.valor, f.valor)
        returning id into v_id;
      end if;
      update public.product_variants set name = f.valor, sort_order = f.ordem, is_active = true, price_override = v_preco,
        stock = case when f.disp and p_ativo then l.unidades else 0 end
      where id = v_id;
      v_ids := v_ids || v_id;
    end loop;
  end loop;

  update public.product_variants set is_active = false, stock = 0
  where product_id = p_produto and is_active and id <> all (v_ids);
end $$;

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
    insert into public.products (seller_id, category_id, title, description, price, currency, stock, image_url, slug, is_active)
    values (l.seller_id, v_cat, v_titulo, v_desc, v_preco, 'AOA', v_stock, coalesce(r.miniatura, r.imagens[1]),
            trim(both '-' from regexp_replace(lower(v_titulo), '[^a-z0-9]+', '-', 'g')) || '-' || left(r.id::text, 6), true)
    returning id into v_produto;
    update public.produtos_importados set product_id = v_produto where id = r.id;
  else
    update public.products set category_id = coalesce(v_cat, category_id), title = v_titulo, description = v_desc,
      price = v_preco, stock = case when v_ativo then v_stock else 0 end,
      image_url = coalesce(r.miniatura, r.imagens[1]), is_active = v_ativo, updated_at = now()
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

revoke execute on function public.zg_variantes_importado(uuid, uuid, boolean, numeric), public.zg_aplicar_importado(uuid) from public, anon, authenticated;

-- O pedido guarda o tamanho e a cor escritos, para quem o prepara.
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
  new.company_id := p.company_id;
  new.status := 'pending';
  new.variant_info := (
    select concat_ws(' · ',
      case when pai.id is not null then
        case lower(pai.variant_type) when 'color' then 'Cor' when 'size' then 'Tamanho' else pai.variant_type end || ': ' || coalesce(pai.name, pai.value) end,
      case lower(f.variant_type) when 'color' then 'Cor' when 'size' then 'Tamanho' else f.variant_type end || ': ' || coalesce(f.name, f.value))
    from public.product_variants f left join public.product_variants pai on pai.id = f.parent_id
    where f.id = new.variant_id and f.product_id = p.id);
  return new;
end $$;

-- Produto com tamanhos ou cores não se compra sem escolher.
create or replace function public.zg_exigir_opcao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if exists (select 1 from public.product_variants where product_id = new.product_id and is_active)
     and not exists (select 1 from public.product_variants v where v.id = new.variant_id and v.product_id = new.product_id and v.is_active
                     and not exists (select 1 from public.product_variants c where c.parent_id = v.id and c.is_active)) then
    raise exception 'Escolhe o tamanho ou a cor antes de comprar.';
  end if;
  return new;
end $$;

create or replace trigger teste_item_opcao before insert on public.order_items for each row execute function public.zg_exigir_opcao();
