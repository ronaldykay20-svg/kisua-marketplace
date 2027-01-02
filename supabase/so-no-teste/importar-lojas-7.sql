-- Só no projecto de teste. Leitura de lojas em segundo plano: uma fila, um
-- segredo interno e um despertador que só chama a função quando há trabalho.

create table if not exists public.importacoes (
  id uuid primary key default gen_random_uuid(),
  criada_por uuid not null default auth.uid(),
  nome text not null,
  pedido jsonb not null default '{}'::jsonb,
  loja_id uuid references public.lojas_importadas(id) on delete cascade,
  estado text not null default 'a_ler' check (estado in ('a_ler', 'terminada', 'falhou', 'parada')),
  fatias integer not null default 0,
  lidos integer not null default 0,
  novos integer not null default 0,
  precos integer not null default 0,
  desaparecidos integer not null default 0,
  ignorados integer not null default 0,
  total integer,
  nota text,
  falhas smallint not null default 0,
  ocupado_ate timestamptz,
  vista boolean not null default false,
  criada_em timestamptz not null default now(),
  actualizada_em timestamptz not null default now(),
  terminada_em timestamptz
);
create unique index if not exists importacoes_uma_por_loja on public.importacoes (loja_id) where estado = 'a_ler';
create index if not exists importacoes_recentes on public.importacoes (criada_em desc);
alter table public.importacoes enable row level security;
drop policy if exists so_admin on public.importacoes;
create policy so_admin on public.importacoes for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- O segredo é gerado aqui e nunca sai da base de dados a não ser para a própria função.
create table if not exists public.importacao_segredo (
  id boolean primary key default true check (id),
  valor text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
alter table public.importacao_segredo enable row level security;
revoke all on public.importacao_segredo from anon, authenticated;
insert into public.importacao_segredo (id) values (true) on conflict (id) do nothing;

-- Pega na leitura seguinte sem que duas fatias peguem na mesma.
create or replace function public.zg_pegar_leitura()
returns setof public.importacoes language sql security definer set search_path = public as $$
  update public.importacoes
     set ocupado_ate = now() + interval '150 seconds', falhas = falhas + 1, actualizada_em = now()
   where id = (select id from public.importacoes
                where estado = 'a_ler' and (ocupado_ate is null or ocupado_ate < now())
                order by actualizada_em limit 1 for update skip locked)
  returning *;
$$;
revoke all on function public.zg_pegar_leitura() from public, anon, authenticated;
grant execute on function public.zg_pegar_leitura() to service_role;

-- A função do servidor também tem de poder arrumar os separadores.
do $do$
declare def text := pg_get_functiondef('public.zg_guardar_seccoes(uuid, jsonb)'::regprocedure);
begin
  if position('service_role' in def) = 0 then
    execute replace(def, 'if not public.has_role(auth.uid(), ''admin'') then',
      'if coalesce(auth.role(), '''') <> ''service_role'' and not public.has_role(auth.uid(), ''admin'') then');
  end if;
end $do$;
grant execute on function public.zg_guardar_seccoes(uuid, jsonb) to service_role;

-- Despertador: de minuto a minuto, e só chama a função se houver leituras paradas a meio.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('importar-fundo', '* * * * *', $cron$
  select net.http_post(
    url := 'https://yezgexdtbfbriytqujsr.supabase.co/functions/v1/importar-fundo',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', s.valor),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000)
  from public.importacao_segredo s
  where exists (select 1 from public.importacoes where estado = 'a_ler' and (ocupado_ate is null or ocupado_ate < now()));
$cron$);
