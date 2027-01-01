-- Importar lojas de outros sites (só base de teste).
-- Fica em rascunho, visível só ao administrador, até o dono autorizar e se publicar.

create table if not exists public.lojas_importadas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  site_url text not null,
  dominio text not null unique,
  plataforma text not null,
  moeda text not null default 'AOA',
  cambio numeric not null default 1 check (cambio > 0),
  margem numeric not null default 20 check (margem >= 0 and margem <= 500),
  unidades integer not null default 5 check (unidades >= 1),
  category_id uuid references public.categories(id) on delete set null,
  logo_url text,
  autorizado boolean not null default false,
  contacto_dono text,
  seller_id uuid references public.sellers(id) on delete set null,
  publicada boolean not null default false,
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);

create table if not exists public.produtos_importados (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas_importadas(id) on delete cascade,
  ref_origem text not null,
  titulo text not null,
  descricao text,
  preco_origem numeric not null check (preco_origem > 0),
  imagens text[] not null default '{}',
  miniatura text,
  link_origem text,
  disponivel boolean not null default true,
  escolhido boolean not null default true,
  product_id uuid references public.products(id) on delete set null,
  unique (loja_id, ref_origem)
);

alter table public.lojas_importadas enable row level security;
alter table public.produtos_importados enable row level security;
revoke all on public.lojas_importadas, public.produtos_importados from anon;
grant select, insert, update, delete on public.lojas_importadas, public.produtos_importados to authenticated;

create policy so_admin on public.lojas_importadas for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy so_admin on public.produtos_importados for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- Preço no Zangu: preço deles, em Kz, mais a margem, arredondado para cima aos 50 Kz.
create or replace function public.zg_preco_importado(p_preco numeric, p_cambio numeric, p_margem numeric)
returns numeric language sql immutable set search_path = public as $$
  select ceil(round(p_preco * p_cambio * (1 + p_margem / 100), 2) / 50) * 50
$$;

create or replace function public.publicar_loja_importada(p_loja uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  l public.lojas_importadas;
  r public.produtos_importados;
  v_seller uuid;
  v_produto uuid;
  v_preco numeric;
  n integer := 0;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode publicar.'; end if;
  select * into l from public.lojas_importadas where id = p_loja for update;
  if not found then raise exception 'Loja não encontrada.'; end if;
  if not l.autorizado then raise exception 'Marca primeiro que o dono da loja autorizou.'; end if;
  if l.moeda <> 'AOA' and l.cambio = 1 then raise exception 'Os preços estão em %. Indica quantos Kz vale 1 %.', l.moeda, l.moeda; end if;

  v_seller := l.seller_id;
  if v_seller is null then
    insert into public.sellers (name, slug, type, is_active, logo_url, avatar_url)
    values (l.nome,
            trim(both '-' from regexp_replace(lower(l.nome), '[^a-z0-9]+', '-', 'g')) || '-' || left(l.id::text, 6),
            'individual', true, l.logo_url, l.logo_url)
    returning id into v_seller;
  else
    update public.sellers set name = l.nome, is_active = true, updated_at = now() where id = v_seller;
  end if;

  for r in select * from public.produtos_importados where loja_id = l.id order by titulo loop
    v_produto := r.product_id;
    v_preco := public.zg_preco_importado(r.preco_origem, l.cambio, l.margem);
    if not r.escolhido then
      if v_produto is not null then update public.products set is_active = false where id = v_produto; end if;
      continue;
    end if;
    if v_produto is null then
      insert into public.products (seller_id, category_id, title, description, price, currency, stock, image_url, slug, is_active)
      values (v_seller, l.category_id, r.titulo, r.descricao, v_preco, 'AOA',
              case when r.disponivel then l.unidades else 0 end, coalesce(r.miniatura, r.imagens[1]),
              trim(both '-' from regexp_replace(lower(r.titulo), '[^a-z0-9]+', '-', 'g')) || '-' || left(r.id::text, 6),
              r.disponivel)
      returning id into v_produto;
      update public.produtos_importados set product_id = v_produto where id = r.id;
    else
      update public.products set category_id = coalesce(l.category_id, category_id), title = r.titulo, description = r.descricao,
        price = v_preco, stock = case when r.disponivel then l.unidades else 0 end, image_url = coalesce(r.miniatura, r.imagens[1]),
        is_active = r.disponivel, updated_at = now()
      where id = v_produto;
    end if;
    delete from public.product_media where product_id = v_produto and type = 'image';
    insert into public.product_media (product_id, url, thumb_url, type, is_cover, sort_order)
    select v_produto, u.url, case when u.i = 1 then coalesce(r.miniatura, u.url) else u.url end, 'image', u.i = 1, u.i
    from unnest(r.imagens) with ordinality as u(url, i);
    n := n + 1;
  end loop;

  update public.lojas_importadas set seller_id = v_seller, publicada = true, actualizado_em = now() where id = l.id;
  return n;
end $$;

create or replace function public.esconder_loja_importada(p_loja uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_seller uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode esconder.'; end if;
  select seller_id into v_seller from public.lojas_importadas where id = p_loja;
  if v_seller is not null then
    update public.sellers set is_active = false where id = v_seller;
    update public.products set is_active = false where seller_id = v_seller;
  end if;
  update public.lojas_importadas set publicada = false, actualizado_em = now() where id = p_loja;
end $$;

-- Passa a loja para a conta do dono (email, ou número de telemóvel com que ele entrou).
create or replace function public.dar_dono_loja_importada(p_loja uuid, p_contacto text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_seller uuid;
  v_user uuid;
  v_num text := regexp_replace(p_contacto, '[^0-9]', '', 'g');
  v_email text := lower(trim(p_contacto));
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador pode dar dono.'; end if;
  select seller_id into v_seller from public.lojas_importadas where id = p_loja;
  if v_seller is null then raise exception 'Publica a loja antes de lhe dar um dono.'; end if;
  if position('@' in v_email) = 0 then
    if v_num like '244%' and length(v_num) = 12 then v_num := substr(v_num, 4); end if;
    if length(v_num) <> 9 then raise exception 'Escreve o email ou o número de 9 dígitos do dono.'; end if;
    v_email := '244' || v_num || '@tel.zangushopping.com';
  end if;
  select id into v_user from auth.users where lower(email) = v_email;
  if v_user is null then raise exception 'Essa pessoa ainda não tem conta no Zangu. Pede-lhe que crie a conta primeiro.'; end if;
  if exists (select 1 from public.sellers where user_id = v_user and id <> v_seller) then
    raise exception 'Essa conta já tem uma loja.';
  end if;
  update public.sellers set user_id = v_user, updated_at = now() where id = v_seller;
  update public.lojas_importadas set contacto_dono = p_contacto, actualizado_em = now() where id = p_loja;
end $$;

revoke execute on function public.publicar_loja_importada(uuid), public.esconder_loja_importada(uuid), public.dar_dono_loja_importada(uuid, text) from public, anon;
grant execute on function public.publicar_loja_importada(uuid), public.esconder_loja_importada(uuid), public.dar_dono_loja_importada(uuid, text) to authenticated;
