-- Regras de dinheiro e stock (aplicadas na base de teste em 01/01/2027).
-- O comprador deixa de poder: pôr frete negativo ou abaixo do real, juntar
-- artigos a um pedido fechado ou pago, apagar pedidos, encomendar mais do que há.

create or replace function public.zg_frete_minimo(p_order uuid) returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare o public.orders; destino public.municipalities; total numeric := 0;
begin
  select * into o from public.orders where id = p_order;
  select * into destino from public.municipalities where code = o.shipping_municipality_code limit 1;
  if destino.id is null then return 0; end if;
  with lojas as (
    select coalesce(s.id, c.id) as loja, coalesce(s.municipality_code, c.municipality_code) as origem,
           sum(coalesce(p.weight_kg, 0) * i.quantity) as peso,
           bool_and(coalesce(case p.free_shipping_scope
             when 'toda_provincia' then destino.province_id = p.free_shipping_province_id
             when 'municipio' then destino.id = any(p.free_shipping_municipality_ids)
             when 'alguns_municipios' then destino.id = any(p.free_shipping_municipality_ids)
             else false end, false)) as gratis
    from public.order_items i
    join public.products p on p.id = i.product_id
    left join public.sellers s on s.id = p.seller_id
    left join public.companies c on c.id = p.company_id
    where i.order_id = p_order
    group by 1, 2
  ), a_pagar as (
    select l.loja, l.origem, l.peso, m.province_id as provincia, coalesce(f.delivery_type, 'standard') as tipo
    from lojas l
    join public.municipalities m on m.code = l.origem
    left join lateral (select delivery_type, source from public.order_freight x
                       where x.order_id = p_order and x.seller_id = l.loja limit 1) f on true
    where l.loja is not null and not l.gratis and coalesce(f.source, '') <> 'pickup'
  ), grupos as (
    -- Lojas da mesma província podem enviar juntas: conta-se o envio mais barato
    select provincia, tipo, sum(peso) as peso, array_agg(loja) as lojas, array_agg(origem) as origens
    from a_pagar group by provincia, tipo
  )
  select coalesce(sum((
    select min((case when r.res->>'source' = 'error'
                     then public.calculate_freight(u.loja, u.origem, o.shipping_municipality_code, 'standard', g.peso)
                     else r.res end->>'price')::numeric)
    from unnest(g.lojas, g.origens) as u(loja, origem),
         lateral (select public.calculate_freight(u.loja, u.origem, o.shipping_municipality_code, g.tipo, g.peso) as res) r
  )), 0) into total from grupos g;
  return total;
end $$;
revoke execute on function public.zg_frete_minimo(uuid) from public, anon, authenticated;

create or replace function public.teste_somar_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders o set
    subtotal = coalesce((select sum(i.unit_price * i.quantity) from public.order_items i where i.order_id = o.id), 0),
    freight_amount = greatest(coalesce((select sum(f.price) from public.order_freight f where f.order_id = o.id), 0), public.zg_frete_minimo(o.id)),
    updated_at = now()
  where o.id = new.order_id;
  update public.orders set total = greatest(subtotal - discount_amount, 0) + freight_amount, shipping_cost = freight_amount where id = new.order_id;
  return new;
end $$;

-- Só há entrega para municípios que existem
create or replace function public.teste_destino_do_pedido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated')
     and not exists (select 1 from public.municipalities where code = new.shipping_municipality_code) then
    raise exception 'Escolhe o município de entrega.';
  end if;
  return new;
end $$;
create or replace trigger teste_destino before insert on public.orders
  for each row execute function public.teste_destino_do_pedido();

create or replace function public.teste_regras_do_item() returns trigger
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  if current_user not in ('anon', 'authenticated') or public.zg_equipa('admin') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then raise exception 'Os artigos de um pedido não se apagam.'; end if;
  select * into o from public.orders where id = new.order_id and user_id = auth.uid();
  if o.id is null or o.status <> 'pending' or o.payment_verified or o.created_at < now() - interval '5 minutes'
     or exists (select 1 from public.order_freight f where f.order_id = new.order_id) then
    raise exception 'Este pedido já está fechado. Faz um pedido novo.';
  end if;
  if new.quantity is null or new.quantity < 1 or new.quantity > 999 or new.quantity <> floor(new.quantity) then
    raise exception 'Quantidade inválida.';
  end if;
  return new;
end $$;
create or replace trigger teste_item_regras before insert or delete on public.order_items
  for each row execute function public.teste_regras_do_item();

create or replace function public.teste_regras_do_frete() returns trigger
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  if current_user in ('anon', 'authenticated') and not public.zg_equipa('admin', 'operacoes', 'financeiro') then
    if tg_op <> 'INSERT' then raise exception 'A entrega de um pedido não se altera.'; end if;
    select * into o from public.orders where id = new.order_id and user_id = auth.uid();
    if o.id is null or o.status <> 'pending' or o.payment_verified or o.created_at < now() - interval '5 minutes'
       or exists (select 1 from public.order_freight f where f.order_id = new.order_id and f.seller_id is not distinct from new.seller_id) then
      raise exception 'Este pedido já está fechado.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.price := greatest(coalesce(new.price, 0), 0);
  return new;
end $$;
create or replace trigger teste_frete_regras before insert or update or delete on public.order_freight
  for each row execute function public.teste_regras_do_frete();

-- Stock: sai quando se encomenda, volta quando se cancela
create or replace function public.zg_stock_mexer(p_product uuid, p_variant uuid, p_qtd numeric, p_exigir boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare nome text; ha numeric; tem_variante boolean := false;
begin
  if p_variant is not null then
    select true into tem_variante from public.product_variants where id = p_variant and product_id = p_product and stock is not null for update;
  end if;
  if coalesce(tem_variante, false) then
    select stock into ha from public.product_variants where id = p_variant;
    if p_exigir and ha < p_qtd then
      select title into nome from public.products where id = p_product;
      raise exception 'Só há % unidades de «%».', greatest(ha, 0), nome;
    end if;
    update public.product_variants set stock = greatest(stock - p_qtd, 0) where id = p_variant;
    update public.products set stock = greatest(stock - p_qtd, 0) where id = p_product and stock is not null;
  else
    select stock, title into ha, nome from public.products where id = p_product for update;
    if p_exigir and ha is not null and ha < p_qtd then raise exception 'Só há % unidades de «%».', greatest(ha, 0), nome; end if;
    update public.products set stock = greatest(stock - p_qtd, 0) where id = p_product and stock is not null;
  end if;
end $$;
revoke execute on function public.zg_stock_mexer(uuid, uuid, numeric, boolean) from public, anon, authenticated;

create or replace function public.teste_stock_do_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zg_stock_mexer(new.product_id, new.variant_id, new.quantity, true);
  return new;
end $$;
create or replace trigger teste_stock_item after insert on public.order_items
  for each row execute function public.teste_stock_do_item();

create or replace function public.teste_stock_do_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare sinal int := 0; i record; linha public.orders;
begin
  if tg_op = 'DELETE' then
    linha := old;
    if old.status in ('pending', 'confirmed') then sinal := -1; end if;
  else
    linha := new;
    if new.status = 'cancelled' and old.status is distinct from 'cancelled' then sinal := -1;
    elsif old.status = 'cancelled' and new.status is distinct from 'cancelled' then sinal := 1; end if;
  end if;
  if sinal <> 0 then
    for i in select product_id, variant_id, quantity from public.order_items where order_id = linha.id loop
      perform public.zg_stock_mexer(i.product_id, i.variant_id, sinal * i.quantity, false);
    end loop;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create or replace trigger teste_stock_estado after update of status on public.orders
  for each row execute function public.teste_stock_do_pedido();
create or replace trigger teste_stock_apagar before delete on public.orders
  for each row execute function public.teste_stock_do_pedido();

create or replace function public.teste_nao_apagar_pedido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and not public.zg_equipa('admin') then
    raise exception 'Os pedidos não se apagam. Podes cancelar.';
  end if;
  return old;
end $$;
create or replace trigger teste_apagar_pedido before delete on public.orders
  for each row execute function public.teste_nao_apagar_pedido();
