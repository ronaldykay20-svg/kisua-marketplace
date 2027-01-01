-- Privacidade (aplicado na base de teste em 01/01/2027).
-- Telefones e moradas só para o próprio e a equipa; documentos de identificação
-- numa pasta privada; mensagens só para quem participa; lances sem comprovativo.

-- 1. Perfis: a linha completa é só do próprio e da equipa
alter policy leitura_publica on public.profiles using (
  auth.uid() = id
  or public.zg_equipa('admin','moderator','financeiro','operacoes','logistica','parceiros','marketing'));

-- O que toda a gente pode ver de um perfil (nome e fotografia nas avaliações)
create or replace view public.perfis_publicos as
  select id, full_name, avatar_url, is_verified from public.profiles;
revoke all on public.perfis_publicos from anon, authenticated;
grant select on public.perfis_publicos to anon, authenticated;

-- 2. Lances: o valor do lance mais alto continua visível, o resto não
create or replace view public.lances_pendentes as
  select auction_id, amount from public.auction_bid_proofs where status = 'pending';
revoke all on public.lances_pendentes from anon, authenticated;
grant select on public.lances_pendentes to authenticated;
alter policy provas_ler on public.auction_bid_proofs using (
  auth.uid() = user_id or public.zg_equipa('admin','moderator','financeiro','marketing'));

-- 3. Mensagens: só o comprador, a loja e a administração
alter policy so_autenticados on public.conversations using (
  auth.uid() = buyer_id or auth.uid() = seller_id
  or exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid())
  or public.zg_equipa('admin'));
alter policy so_autenticados on public.messages using (
  exists (select 1 from public.conversations c where c.id = conversation_id));

-- 4. BI, NIF e alvará numa pasta privada
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do update set public = false;
create policy documentos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy documentos_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and ((storage.foldername(name))[1] = auth.uid()::text
    or public.zg_equipa('admin','moderator','parceiros')));
-- Ninguém de fora lista os documentos antigos que estejam na pasta pública
alter policy ficheiros_publicos_ler on storage.objects using (
  bucket_id = any (array['products','sellers','banners','ads','videos'])
  and not (bucket_id = 'sellers' and name like 'candidaturas/documentos/%'));

-- 5. O aviso aos administradores de uma candidatura nova é criado pela própria base:
-- um utilizador normal não pode (nem deve) escrever notificações a outras pessoas.
create or replace function public.zg_avisar_candidatura() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'dropship_stores' then
    insert into public.notifications(user_id, title, message, type, link_url, is_read)
    select r.user_id, '🆕 Nova candidatura a Afiliado — AÇÃO NECESSÁRIA',
      concat_ws(E'\n', 'Loja: ' || new.store_name, 'Aprove ou rejeite no painel de administração.'),
      'pendente', '/admin?tab=afiliados', false
    from public.user_roles r where r.role = 'admin';
  else
    insert into public.notifications(user_id, title, message, type, link_url, is_read)
    select r.user_id, '🆕 Nova candidatura a Fornecedor — AÇÃO NECESSÁRIA',
      concat_ws(E'\n', 'Empresa: ' || new.company_name, 'Aprove ou rejeite no painel de administração.'),
      'pendente', '/admin?tab=fornecedores', false
    from public.user_roles r where r.role = 'admin';
  end if;
  return new;
end $$;
drop trigger if exists zg_avisar_candidatura on public.dropship_stores;
create trigger zg_avisar_candidatura after insert on public.dropship_stores
  for each row execute function public.zg_avisar_candidatura();
drop trigger if exists zg_avisar_candidatura on public.suppliers;
create trigger zg_avisar_candidatura after insert on public.suppliers
  for each row execute function public.zg_avisar_candidatura();
