-- SÓ NA BASE DE DADOS DE TESTE (já aplicado).
create table if not exists public.codigos_telefone (
  telefone text not null,
  finalidade text not null check (finalidade in ('registo','reposicao')),
  codigo_hash text not null,
  expira_em timestamptz not null,
  tentativas int not null default 0,
  primary key (telefone, finalidade)
);

create table if not exists public.envios_telefone (
  id bigint generated always as identity primary key,
  telefone text not null,
  criado_em timestamptz not null default now()
);
create index if not exists envios_telefone_numero on public.envios_telefone (telefone, criado_em);
create index if not exists envios_telefone_data on public.envios_telefone (criado_em);

-- Sem regras de acesso: só o servidor (service_role) lê e escreve.
alter table public.codigos_telefone enable row level security;
alter table public.envios_telefone enable row level security;
revoke all on public.codigos_telefone, public.envios_telefone from anon, authenticated;

create or replace function public.conta_por_email(p_email text)
returns table (id uuid, confirmada boolean)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.email_confirmed_at is not null from auth.users u where u.email = lower(p_email) limit 1
$$;
revoke all on function public.conta_por_email(text) from public, anon, authenticated;
grant execute on function public.conta_por_email(text) to service_role;
