-- Produtos das lojas verdadeiras (importadas e publicadas) que podem ir para
-- os cartões do banner da página inicial. Até dois por categoria; mudam a cada dia.
-- Os que têm desconto vêm primeiro. Consumíveis (pilhas, tinteiros, lâminas…) ficam
-- de fora: não servem de montra ao departamento. Aplicado na base de teste.
-- (As escolhas do Adm ficam em site_settings, chave "home_banner_cartoes".)
create or replace function public.zg_banner_reais()
returns table (dep text, sub text, id uuid, title text, price numeric, image_url text, discount_percent numeric)
language sql stable security definer set search_path = public as $$
  with recursive r as (
    select c.id, c.id as raiz, c.slug from categories c where c.parent_id is null
    union all
    select c.id, r.raiz, c.slug from categories c join r on c.parent_id = r.id
  ),
  candidatos as (
    select d.slug as dep, r.slug as sub, p.id, p.title::text, p.price::numeric, p.image_url::text, p.discount_percent::numeric,
           row_number() over (partition by p.category_id
             order by (coalesce(p.discount_percent, 0) > 0) desc, md5(p.id::text || current_date::text)) as n
    from products p
    join lojas_importadas l on l.seller_id = p.seller_id and l.publicada
    join r on r.id = p.category_id
    join categories d on d.id = r.raiz
    where p.is_active and p.stock > 0 and p.price > 0 and coalesce(p.image_url, '') <> ''
      and p.title !~* '^(pilha|cartucho|tinteiro|toner|tape|l[âa]mina|protector)'
  )
  select c.dep, c.sub, c.id, c.title, c.price, c.image_url, c.discount_percent from candidatos c where c.n <= 2;
$$;

revoke all on function public.zg_banner_reais() from public;
grant execute on function public.zg_banner_reais() to anon, authenticated;
