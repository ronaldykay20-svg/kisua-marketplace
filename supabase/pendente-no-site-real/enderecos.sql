-- Endereços guardados (página «Endereços» e finalização da compra).
-- Já aplicado na base de teste. No site real só deve correr quando se publicar
-- esta versão; até lá a página guarda os endereços no telemóvel.
create table if not exists public.user_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Casa',
  name text not null,
  phone text not null,
  province_id text,
  province_name text,
  municipality_code text,
  municipality_name text,
  street text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists user_addresses_user on public.user_addresses(user_id);
alter table public.user_addresses enable row level security;
drop policy if exists enderecos_do_proprio on public.user_addresses;
create policy enderecos_do_proprio on public.user_addresses for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.user_addresses to authenticated;
