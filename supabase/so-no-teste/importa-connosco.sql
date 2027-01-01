-- Importa Connosco, «Cole o link» (só base de teste).
-- O cliente cola o link, vê a estimativa e pede confirmação; o Adm confirma e compra em nome dele.

create table if not exists public.importa_config (
  id integer primary key default 1 check (id = 1),
  cambio numeric not null default 1250 check (cambio > 0),
  comissao_pct numeric not null default 10 check (comissao_pct between 0 and 200),
  alfandega_pct numeric not null default 16 check (alfandega_pct between 0 and 100),
  envio_usd numeric not null default 15 check (envio_usd >= 0),
  entrega_kz numeric not null default 2000 check (entrega_kz >= 0),
  frete_gratis boolean not null default false,
  limite_mensal integer not null default 100 check (limite_mensal >= 0),
  limite_dia integer not null default 5 check (limite_dia >= 0),
  cache_horas integer not null default 12 check (cache_horas between 0 and 168),
  nota text not null default '',
  actualizado_em timestamptz not null default now()
);
insert into public.importa_config (id) values (1) on conflict do nothing;
alter table public.importa_config enable row level security;
create policy importa_config_ler on public.importa_config for select to anon, authenticated using (true);
create policy importa_config_gerir on public.importa_config for update to authenticated
  using (public.zg_equipa('admin')) with check (public.zg_equipa('admin'));

-- A chave do serviço de consulta: ninguém a lê pela aplicação, só a função do servidor.
create table if not exists public.importa_segredos (
  id integer primary key default 1 check (id = 1),
  canopy_chave text,
  actualizado_em timestamptz not null default now()
);
alter table public.importa_segredos enable row level security;
revoke all on public.importa_segredos from anon, authenticated;

create table if not exists public.importa_consultas (
  id bigint generated always as identity primary key,
  user_id uuid,
  chave text not null,
  paga boolean not null default false,
  dados jsonb,
  criada_em timestamptz not null default now()
);
create index if not exists importa_consultas_chave on public.importa_consultas (chave, criada_em desc);
create index if not exists importa_consultas_pagas on public.importa_consultas (criada_em) where paga;
alter table public.importa_consultas enable row level security;
revoke all on public.importa_consultas from anon, authenticated;

-- Reserva uma consulta paga, respeitando o limite do mês e o de cada cliente.
create or replace function public.zg_importa_reservar(p_user uuid, p_chave text)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.importa_config; v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('importa_consulta'));
  select * into c from public.importa_config where id = 1;
  if (select count(*) from public.importa_consultas where paga and criada_em >= date_trunc('month', now())) >= c.limite_mensal then
    raise exception 'limite_mensal';
  end if;
  if (select count(*) from public.importa_consultas where paga and user_id = p_user and criada_em > now() - interval '24 hours') >= c.limite_dia then
    raise exception 'limite_dia';
  end if;
  insert into public.importa_consultas (user_id, chave, paga) values (p_user, p_chave, true) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.zg_importa_reservar(uuid, text) from public, anon, authenticated;
grant execute on function public.zg_importa_reservar(uuid, text) to service_role;

create or replace function public.zg_importa_guardar_chave(p_chave text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.zg_equipa('admin') then raise exception 'Sem permissão'; end if;
  insert into public.importa_segredos (id, canopy_chave) values (1, nullif(trim(p_chave), ''))
  on conflict (id) do update set canopy_chave = excluded.canopy_chave, actualizado_em = now();
end $$;
create or replace function public.zg_importa_estado()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.zg_equipa('admin') then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'tem_chave', exists (select 1 from public.importa_segredos where canopy_chave is not null),
    'usadas', (select count(*) from public.importa_consultas where paga and criada_em >= date_trunc('month', now())));
end $$;
revoke execute on function public.zg_importa_guardar_chave(text), public.zg_importa_estado() from public, anon;
grant execute on function public.zg_importa_guardar_chave(text), public.zg_importa_estado() to authenticated;

create table if not exists public.importa_pedidos (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default 'IC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  link text not null check (link ~* '^https?://' and length(link) <= 1000),
  loja text not null default '' check (length(loja) <= 120),
  titulo text not null check (length(trim(titulo)) between 3 and 300),
  imagem text check (imagem is null or (imagem ~* '^https://' and length(imagem) <= 1000)),
  opcoes text not null default '' check (length(opcoes) <= 300),
  quantidade integer not null default 1 check (quantidade between 1 and 20),
  preco_usd numeric not null check (preco_usd > 0 and preco_usd <= 20000),
  preco_lido boolean not null default false,
  captura_path text,
  comprovativo_path text,
  telefone text not null check (length(trim(telefone)) between 9 and 30),
  cambio numeric not null default 0,
  comissao_pct numeric not null default 0,
  alfandega_pct numeric not null default 0,
  envio_usd numeric not null default 0 check (envio_usd >= 0),
  entrega_kz numeric not null default 0 check (entrega_kz >= 0),
  produto_kz numeric not null default 0,
  envio_kz numeric not null default 0,
  alfandega_kz numeric not null default 0,
  comissao_kz numeric not null default 0,
  total_kz numeric not null default 0,
  estado text not null default 'pedido'
    check (estado in ('pedido','confirmado','recusado','pago','comprado','enviado','entregue','cancelado')),
  nota text not null default '' check (length(nota) <= 500),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);
create index if not exists importa_pedidos_dono on public.importa_pedidos (user_id, criado_em desc);
alter table public.importa_pedidos enable row level security;
create policy importa_ver on public.importa_pedidos for select to authenticated
  using (user_id = auth.uid() or public.zg_equipa('admin', 'operacoes'));
create policy importa_pedir on public.importa_pedidos for insert to authenticated with check (user_id = auth.uid());
create policy importa_gerir on public.importa_pedidos for update to authenticated
  using (public.zg_equipa('admin')) with check (public.zg_equipa('admin'));

-- As contas são sempre feitas aqui: o que o telemóvel enviar sobre taxas e totais é ignorado.
create or replace function public.zg_importa_calcular()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.importa_config;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.importa_pedidos where user_id = new.user_id and estado = 'pedido') >= 10 then
      raise exception 'Já tens 10 pedidos à espera. Aguarda a confirmação.';
    end if;
    select * into c from public.importa_config where id = 1;
    new.estado := 'pedido';
    new.nota := '';
    new.comprovativo_path := null;
    new.criado_em := now();
    new.cambio := c.cambio;
    new.comissao_pct := c.comissao_pct;
    new.alfandega_pct := c.alfandega_pct;
    new.entrega_kz := c.entrega_kz;
    new.envio_usd := case when c.frete_gratis then 0 else c.envio_usd * new.quantidade end;
    new.preco_lido := exists (select 1 from public.importa_consultas q
      where q.dados->>'link' = new.link and (q.dados->>'preco_usd')::numeric = new.preco_usd and q.criada_em > now() - interval '2 days');
  end if;
  new.produto_kz := round(new.preco_usd * new.quantidade * new.cambio);
  new.envio_kz := round(new.envio_usd * new.cambio);
  new.alfandega_kz := round((new.produto_kz + new.envio_kz) * new.alfandega_pct / 100);
  new.comissao_kz := round(new.produto_kz * new.comissao_pct / 100);
  new.total_kz := new.produto_kz + new.envio_kz + new.alfandega_kz + new.comissao_kz + new.entrega_kz;
  new.actualizado_em := now();
  return new;
end $$;
create or replace trigger zg_importa_calcular before insert or update on public.importa_pedidos
  for each row execute function public.zg_importa_calcular();

create or replace function public.zg_importa_avisar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_titulo text; v_texto text; v_total text;
begin
  v_total := translate(to_char(new.total_kz, 'FM999,999,999'), ',', ' ') || ' Kz';
  if tg_op = 'INSERT' then
    v_titulo := 'Novo pedido Importa Connosco';
    v_texto := new.numero || ': ' || new.quantidade || ' × ' || left(new.titulo, 120) || ' · estimativa ' || v_total;
  elsif new.comprovativo_path is distinct from old.comprovativo_path and new.comprovativo_path is not null then
    v_titulo := 'Comprovativo enviado';
    v_texto := new.numero || ': confirma o pagamento de ' || v_total;
  elsif new.estado = 'cancelado' and old.estado <> 'cancelado' then
    v_titulo := 'Pedido de importação cancelado';
    v_texto := new.numero || ': o cliente cancelou.';
  end if;
  if v_titulo is not null then
    insert into public.notifications (user_id, type, title, message, link_url)
    select distinct u.user_id, 'pendente', v_titulo, v_texto, '/admin?aba=importa'
    from public.user_roles u where u.role::text in ('admin', 'operacoes');
    return null;
  end if;
  if tg_op = 'UPDATE' and new.estado is distinct from old.estado then
    v_titulo := case new.estado
      when 'confirmado' then 'Pedido confirmado: já podes pagar'
      when 'recusado' then 'Não conseguimos fazer este pedido'
      when 'pago' then 'Pagamento recebido'
      when 'comprado' then 'Já comprámos o teu produto'
      when 'enviado' then 'O teu produto está a caminho'
      when 'entregue' then 'Produto entregue' end;
    if v_titulo is not null then
      insert into public.notifications (user_id, type, title, message, link_url)
      values (new.user_id, 'pendente', v_titulo,
        new.numero || ': ' || left(new.titulo, 100) || ' · ' || v_total || case when new.nota <> '' then ' · ' || new.nota else '' end,
        '/importa-connosco?aba=pedidos');
    end if;
  end if;
  return null;
end $$;
create or replace trigger zg_importa_avisar after insert or update on public.importa_pedidos
  for each row execute function public.zg_importa_avisar();
revoke execute on function public.zg_importa_calcular(), public.zg_importa_avisar() from public, anon, authenticated;

-- O que o cliente pode mudar no seu pedido: cancelar e anexar o comprovativo.
create or replace function public.zg_importa_cancelar(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.importa_pedidos set estado = 'cancelado'
  where id = p_id and user_id = auth.uid() and estado in ('pedido', 'confirmado') and comprovativo_path is null;
  if not found then raise exception 'Este pedido já não pode ser cancelado aqui.'; end if;
end $$;
create or replace function public.zg_importa_comprovativo(p_id uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_path is null or p_path not like auth.uid()::text || '/importa-%' then raise exception 'Ficheiro inválido.'; end if;
  update public.importa_pedidos set comprovativo_path = p_path
  where id = p_id and user_id = auth.uid() and estado = 'confirmado';
  if not found then raise exception 'Este pedido ainda não está à espera de pagamento.'; end if;
end $$;
revoke execute on function public.zg_importa_cancelar(uuid), public.zg_importa_comprovativo(uuid, text) from public, anon;
grant execute on function public.zg_importa_cancelar(uuid), public.zg_importa_comprovativo(uuid, text) to authenticated;

-- A gestão vê as capturas e os comprovativos destes pedidos.
create policy zg_importa_ficheiros on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and storage.filename(name) like 'importa-%' and public.zg_equipa('admin', 'operacoes', 'financeiro'));

-- AliExpress: segunda chave, limite próprio, e o envio para Angola quando o serviço o mostra.
alter table public.importa_segredos add column if not exists aliexpress_chave text;
alter table public.importa_config add column if not exists limite_ali integer not null default 200 check (limite_ali >= 0);

create or replace function public.zg_importa_reservar(p_user uuid, p_chave text)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.importa_config; v_id bigint; v_servico text := split_part(p_chave, ':', 1);
begin
  perform pg_advisory_xact_lock(hashtext('importa_consulta'));
  select * into c from public.importa_config where id = 1;
  if (select count(*) from public.importa_consultas where paga and chave like v_servico || ':%' and criada_em >= date_trunc('month', now()))
     >= (case when v_servico = 'ali' then c.limite_ali else c.limite_mensal end) then
    raise exception 'limite_mensal';
  end if;
  if (select count(*) from public.importa_consultas where paga and user_id = p_user and criada_em > now() - interval '24 hours') >= c.limite_dia then
    raise exception 'limite_dia';
  end if;
  insert into public.importa_consultas (user_id, chave, paga) values (p_user, p_chave, true) returning id into v_id;
  return v_id;
end $$;

drop function if exists public.zg_importa_guardar_chave(text);
create or replace function public.zg_importa_guardar_chave(p_chave text, p_servico text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.zg_equipa('admin') then raise exception 'Sem permissão'; end if;
  insert into public.importa_segredos (id) values (1) on conflict (id) do nothing;
  if p_servico = 'amazon' then
    update public.importa_segredos set canopy_chave = nullif(trim(p_chave), ''), actualizado_em = now() where id = 1;
  elsif p_servico = 'ali' then
    update public.importa_segredos set aliexpress_chave = nullif(trim(p_chave), ''), actualizado_em = now() where id = 1;
  else
    raise exception 'Serviço desconhecido';
  end if;
end $$;
revoke execute on function public.zg_importa_guardar_chave(text, text) from public, anon;
grant execute on function public.zg_importa_guardar_chave(text, text) to authenticated;

create or replace function public.zg_importa_estado()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.zg_equipa('admin') then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'tem_chave', exists (select 1 from public.importa_segredos where canopy_chave is not null),
    'tem_ali', exists (select 1 from public.importa_segredos where aliexpress_chave is not null),
    'usadas', (select count(*) from public.importa_consultas where paga and chave like 'amazon:%' and criada_em >= date_trunc('month', now())),
    'usadas_ali', (select count(*) from public.importa_consultas where paga and chave like 'ali:%' and criada_em >= date_trunc('month', now())));
end $$;

create or replace function public.zg_importa_calcular()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.importa_config; v_envio numeric;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.importa_pedidos where user_id = new.user_id and estado = 'pedido') >= 10 then
      raise exception 'Já tens 10 pedidos à espera. Aguarda a confirmação.';
    end if;
    select * into c from public.importa_config where id = 1;
    new.estado := 'pedido';
    new.nota := '';
    new.comprovativo_path := null;
    new.criado_em := now();
    new.cambio := c.cambio;
    new.comissao_pct := c.comissao_pct;
    new.alfandega_pct := c.alfandega_pct;
    new.entrega_kz := c.entrega_kz;
    -- Quando a consulta mostrou o envio para Angola, é esse que conta.
    select (q.dados->>'envio_usd')::numeric into v_envio from public.importa_consultas q
      where q.dados->>'link' = new.link and q.dados->>'envio_usd' is not null and q.criada_em > now() - interval '2 days'
      order by q.criada_em desc limit 1;
    new.envio_usd := case when c.frete_gratis then 0 else coalesce(v_envio, c.envio_usd) * new.quantidade end;
    new.preco_lido := exists (select 1 from public.importa_consultas q
      where q.dados->>'link' = new.link and q.criada_em > now() - interval '2 days'
        and ((q.dados->>'preco_usd')::numeric = new.preco_usd
          or exists (select 1 from jsonb_array_elements(coalesce(q.dados->'opcoes', '[]'::jsonb)) o where (o->>'preco_usd')::numeric = new.preco_usd)));
  end if;
  new.produto_kz := round(new.preco_usd * new.quantidade * new.cambio);
  new.envio_kz := round(new.envio_usd * new.cambio);
  new.alfandega_kz := round((new.produto_kz + new.envio_kz) * new.alfandega_pct / 100);
  new.comissao_kz := round(new.produto_kz * new.comissao_pct / 100);
  new.total_kz := new.produto_kz + new.envio_kz + new.alfandega_kz + new.comissao_kz + new.entrega_kz;
  new.actualizado_em := now();
  return new;
end $$;

-- Montra do Importa Connosco: produtos de lojas de fora que o Adm escolhe e o cliente pode importar.
create table if not exists public.importa_montra (
  id uuid primary key default gen_random_uuid(),
  loja text not null check (loja in ('AliExpress', 'Shein', 'Amazon', 'Outra loja')),
  link text not null unique check (link ~* '^https?://' and length(link) <= 1000),
  titulo text not null check (length(trim(titulo)) between 3 and 200),
  imagem text check (imagem is null or (imagem ~* '^https://' and length(imagem) <= 1000)),
  preco_usd numeric not null check (preco_usd > 0 and preco_usd <= 20000),
  envio_usd numeric check (envio_usd is null or (envio_usd >= 0 and envio_usd <= 2000)),
  opcoes text[] not null default '{}',
  visivel boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists importa_montra_novos on public.importa_montra (criado_em desc) where visivel;
alter table public.importa_montra enable row level security;
create policy importa_montra_ver on public.importa_montra for select to anon, authenticated using (visivel);
create policy importa_montra_gerir on public.importa_montra for all to authenticated
  using (public.zg_equipa('admin')) with check (public.zg_equipa('admin'));

-- O pedido feito a partir da montra conta o preço como confirmado pela loja e usa o envio dela.
create or replace function public.zg_importa_calcular()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.importa_config; m public.importa_montra; v_envio numeric;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.importa_pedidos where user_id = new.user_id and estado = 'pedido') >= 10 then
      raise exception 'Já tens 10 pedidos à espera. Aguarda a confirmação.';
    end if;
    select * into c from public.importa_config where id = 1;
    select * into m from public.importa_montra where link = new.link and visivel;
    new.estado := 'pedido';
    new.nota := '';
    new.comprovativo_path := null;
    new.criado_em := now();
    new.cambio := c.cambio;
    new.comissao_pct := c.comissao_pct;
    new.alfandega_pct := c.alfandega_pct;
    new.entrega_kz := c.entrega_kz;
    -- Envio: o da montra; senão o que a consulta mostrou; senão a estimativa do Zangu.
    v_envio := m.envio_usd;
    if v_envio is null then
      select (q.dados->>'envio_usd')::numeric into v_envio from public.importa_consultas q
        where q.dados->>'link' = new.link and q.dados->>'envio_usd' is not null and q.criada_em > now() - interval '2 days'
        order by q.criada_em desc limit 1;
    end if;
    new.envio_usd := case when c.frete_gratis then 0 else coalesce(v_envio, c.envio_usd) * new.quantidade end;
    new.preco_lido := coalesce(m.preco_usd = new.preco_usd, false) or exists (select 1 from public.importa_consultas q
      where q.dados->>'link' = new.link and q.criada_em > now() - interval '2 days'
        and ((q.dados->>'preco_usd')::numeric = new.preco_usd
          or exists (select 1 from jsonb_array_elements(coalesce(q.dados->'opcoes', '[]'::jsonb)) o where (o->>'preco_usd')::numeric = new.preco_usd)));
  end if;
  new.produto_kz := round(new.preco_usd * new.quantidade * new.cambio);
  new.envio_kz := round(new.envio_usd * new.cambio);
  new.alfandega_kz := round((new.produto_kz + new.envio_kz) * new.alfandega_pct / 100);
  new.comissao_kz := round(new.produto_kz * new.comissao_pct / 100);
  new.total_kz := new.produto_kz + new.envio_kz + new.alfandega_kz + new.comissao_kz + new.entrega_kz;
  new.actualizado_em := now();
  return new;
end $$;
