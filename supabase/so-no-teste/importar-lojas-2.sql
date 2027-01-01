-- Importar lojas, parte 2 (só base de teste): fotos, contactos, município, edição que
-- sobrevive à actualização, publicação em lotes e apagar sem perder encomendas.

alter table public.lojas_importadas
  add column if not exists descricao text,
  add column if not exists capa_url text,
  add column if not exists fotos_site jsonb not null default '{}',
  add column if not exists telefone text,
  add column if not exists email_loja text,
  add column if not exists morada text,
  add column if not exists municipality_id uuid references public.municipalities(id) on delete set null,
  add column if not exists lida_em timestamptz;

alter table public.produtos_importados
  add column if not exists categoria_origem text,
  add column if not exists categoria_auto uuid references public.categories(id) on delete set null,
  add column if not exists categoria_minha uuid references public.categories(id) on delete set null,
  add column if not exists titulo_meu text,
  add column if not exists descricao_minha text,
  add column if not exists preco_meu numeric check (preco_meu > 0),
  add column if not exists removido boolean not null default false,
  add column if not exists visto_em timestamptz;

create index if not exists produtos_importados_loja_id_idx on public.produtos_importados (loja_id, id);

-- Passa um produto importado para o site (interno).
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
begin
  select * into r from public.produtos_importados where id = p_item;
  if not found then return; end if;
  select * into l from public.lojas_importadas where id = r.loja_id;
  if l.seller_id is null then return; end if;

  v_produto := r.product_id;
  v_ativo := r.escolhido and r.disponivel and not r.removido and l.publicada;
  if v_produto is null and not v_ativo then return; end if;

  v_preco := coalesce(r.preco_meu, public.zg_preco_importado(r.preco_origem, l.cambio, l.margem));
  v_titulo := coalesce(nullif(trim(r.titulo_meu), ''), r.titulo);
  v_desc := coalesce(nullif(trim(r.descricao_minha), ''), r.descricao);
  v_cat := coalesce(r.categoria_minha, l.category_id, r.categoria_auto);

  if v_produto is null then
    insert into public.products (seller_id, category_id, title, description, price, currency, stock, image_url, slug, is_active)
    values (l.seller_id, v_cat, v_titulo, v_desc, v_preco, 'AOA', l.unidades, coalesce(r.miniatura, r.imagens[1]),
            trim(both '-' from regexp_replace(lower(v_titulo), '[^a-z0-9]+', '-', 'g')) || '-' || left(r.id::text, 6), true)
    returning id into v_produto;
    update public.produtos_importados set product_id = v_produto where id = r.id;
  else
    update public.products set category_id = coalesce(v_cat, category_id), title = v_titulo, description = v_desc,
      price = v_preco, stock = case when v_ativo then l.unidades else 0 end,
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
end $$;

-- Cria ou actualiza a loja no site (interno).
create or replace function public.zg_preparar_loja_importada(p_loja uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  l public.lojas_importadas;
  m record;
  v_seller uuid;
begin
  select * into l from public.lojas_importadas where id = p_loja for update;
  if not found then raise exception 'Loja não encontrada.'; end if;
  if not l.autorizado then raise exception 'Marca primeiro que o dono da loja autorizou.'; end if;
  if l.moeda <> 'AOA' and l.cambio = 1 then raise exception 'Os preços estão em %. Indica quantos Kz vale 1 %.', l.moeda, l.moeda; end if;

  select mu.id, mu.code, mu.province_id, pr.name as provincia into m
  from public.municipalities mu join public.provinces pr on pr.id = mu.province_id
  where mu.id = l.municipality_id;

  v_seller := l.seller_id;
  if v_seller is null then
    if m.id is null then raise exception 'Escolhe o município da loja, para a entrega poder ser calculada.'; end if;
    insert into public.sellers (name, slug, type, is_active)
    values (l.nome,
            trim(both '-' from regexp_replace(lower(l.nome), '[^a-z0-9]+', '-', 'g')) || '-' || left(l.id::text, 6),
            'individual', true)
    returning id into v_seller;
  end if;

  -- Quando a loja já tem dono, o perfil é dele: só se volta a mostrar.
  update public.sellers set is_active = true, updated_at = now() where id = v_seller;
  update public.sellers set
      name = l.nome,
      description = coalesce(l.descricao, description),
      logo_url = coalesce(l.logo_url, logo_url), avatar_url = coalesce(l.logo_url, avatar_url),
      cover_url = coalesce(l.capa_url, cover_url), banner_url = coalesce(l.capa_url, banner_url),
      municipality_id = coalesce(m.id, municipality_id), municipality_code = coalesce(m.code, municipality_code),
      province_id = coalesce(m.province_id, province_id), province = coalesce(m.provincia, province)
  where id = v_seller and user_id is null;

  update public.lojas_importadas set seller_id = v_seller, publicada = true, actualizado_em = now() where id = l.id;
end $$;

-- Publica aos bocados, para uma loja grande não passar o tempo limite.
-- Devolve o último produto tratado; devolve nulo quando acabou.
create or replace function public.publicar_loja_importada_lote(p_loja uuid, p_depois uuid default null, p_limite integer default 100)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_ultimo uuid;
  v_lim integer := least(greatest(coalesce(p_limite, 100), 1), 200);
  n integer := 0;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode publicar.'; end if;
  if p_depois is null then perform public.zg_preparar_loja_importada(p_loja); end if;
  for r in select id from public.produtos_importados
           where loja_id = p_loja and (p_depois is null or id > p_depois) order by id limit v_lim loop
    perform public.zg_aplicar_importado(r.id);
    v_ultimo := r.id;
    n := n + 1;
  end loop;
  return case when n < v_lim then null else v_ultimo end;
end $$;

create or replace function public.publicar_loja_importada(p_loja uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode publicar.'; end if;
  perform public.zg_preparar_loja_importada(p_loja);
  for r in select id from public.produtos_importados where loja_id = p_loja order by id loop
    perform public.zg_aplicar_importado(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.aplicar_produto_importado(p_item uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode editar.'; end if;
  perform public.zg_aplicar_importado(p_item);
end $$;

create or replace function public.apagar_loja_importada(p_loja uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_seller uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode apagar.'; end if;
  select seller_id into v_seller from public.lojas_importadas where id = p_loja;
  if v_seller is not null then
    if exists (select 1 from public.sellers where id = v_seller and user_id is not null) then
      raise exception 'Esta loja já tem dono. Só a podes esconder.';
    end if;
    if exists (select 1 from public.order_items i join public.products p on p.id = i.product_id where p.seller_id = v_seller) then
      raise exception 'Esta loja já tem encomendas. Esconde-a, para não se perder o histórico.';
    end if;
    delete from public.products where id in (select product_id from public.produtos_importados where loja_id = p_loja and product_id is not null);
    if exists (select 1 from public.products where seller_id = v_seller) then
      update public.sellers set is_active = false where id = v_seller;
    else
      delete from public.sellers where id = v_seller;
    end if;
  end if;
  delete from public.lojas_importadas where id = p_loja;
end $$;

revoke execute on function public.zg_aplicar_importado(uuid), public.zg_preparar_loja_importada(uuid) from public, anon, authenticated;
revoke execute on function public.publicar_loja_importada_lote(uuid, uuid, integer), public.publicar_loja_importada(uuid),
  public.aplicar_produto_importado(uuid), public.apagar_loja_importada(uuid) from public, anon;
grant execute on function public.publicar_loja_importada_lote(uuid, uuid, integer), public.publicar_loja_importada(uuid),
  public.aplicar_produto_importado(uuid), public.apagar_loja_importada(uuid) to authenticated;

-- Depois de mudar nome, fotos ou município de uma loja já publicada.
create or replace function public.aplicar_perfil_loja_importada(p_loja uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode editar.'; end if;
  if exists (select 1 from public.lojas_importadas where id = p_loja and publicada) then
    perform public.zg_preparar_loja_importada(p_loja);
  end if;
end $$;
revoke execute on function public.aplicar_perfil_loja_importada(uuid) from public, anon;
grant execute on function public.aplicar_perfil_loja_importada(uuid) to authenticated;
