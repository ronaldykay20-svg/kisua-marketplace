-- Correr no site real só quando esta versão for publicada.
-- O comentário escrito nas avaliações de loja precisa desta coluna.
alter table public.seller_reviews add column if not exists comment text;
alter table public.company_reviews add column if not exists comment text;
