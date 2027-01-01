-- Montra da página inicial: no máximo `por_loja` produtos de cada loja, dados
-- à vez (o mais recente de cada uma, depois o segundo…). Assim uma loja com
-- milhares de produtos importados não tapa as outras.
create or replace function public.zg_vitrine(por_loja int default 80)
returns setof public.products
language sql stable security invoker set search_path = public as $$
  select p.*
  from public.products p
  join (
    select id, row_number() over (
      partition by coalesce(seller_id, company_id) order by created_at desc, id) as vez
    from public.products where is_active
  ) t using (id)
  where t.vez <= least(greatest(por_loja, 1), 200)
  order by t.vez, p.created_at desc, p.id
  limit 900
$$;
grant execute on function public.zg_vitrine(int) to anon, authenticated;
