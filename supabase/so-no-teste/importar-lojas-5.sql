-- Só no projecto de teste: escolher categorias e continuar a leitura por partes.
alter table public.lojas_importadas
  add column if not exists categorias jsonb, -- nulo = todas; senão, as que se vendem
  add column if not exists retoma jsonb;     -- onde a leitura parou

-- «Alimentação / Frutas / Banana» ou «/Alimentação/Frutas/Banana/» → «Alimentação / Frutas»
create or replace function public.zg_categoria_curta(p text)
returns text language sql immutable set search_path to 'public' as $$
  select coalesce(array_to_string((array(
    select btrim(x) from regexp_split_to_table(coalesce(p, ''), '/') with ordinality t(x, i)
    where btrim(x) <> '' order by i))[1:2], ' / '), '')
$$;

create or replace function public.zg_categorias_importadas(p_loja uuid)
returns table(categoria text, total bigint, escolhidos bigint)
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador.'; end if;
  return query
    select public.zg_categoria_curta(p.categoria_origem), count(*), count(*) filter (where p.escolhido)
    from public.produtos_importados p
    where p.loja_id = p_loja and not p.removido
    group by 1 order by 1;
end $$;

-- Só mexe nas categorias que mudam: o que foi retirado produto a produto fica.
create or replace function public.zg_escolher_categorias(p_loja uuid, p_categorias text[])
returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_antes jsonb; n integer;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Só o administrador.'; end if;
  select categorias into v_antes from public.lojas_importadas where id = p_loja for update;
  update public.produtos_importados set escolhido = false
    where loja_id = p_loja and escolhido and not (public.zg_categoria_curta(categoria_origem) = any(p_categorias));
  if v_antes is not null then
    update public.produtos_importados set escolhido = true
      where loja_id = p_loja and not escolhido
        and public.zg_categoria_curta(categoria_origem) = any(p_categorias)
        and not (v_antes ? public.zg_categoria_curta(categoria_origem));
  end if;
  update public.lojas_importadas set categorias = to_jsonb(p_categorias), actualizado_em = now() where id = p_loja;
  select count(*) into n from public.produtos_importados where loja_id = p_loja and escolhido and not removido;
  return n;
end $$;

revoke execute on function public.zg_categorias_importadas(uuid), public.zg_escolher_categorias(uuid, text[]) from public, anon;
grant execute on function public.zg_categorias_importadas(uuid), public.zg_escolher_categorias(uuid, text[]) to authenticated;
