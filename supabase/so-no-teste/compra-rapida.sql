-- Compra só com nome e telefone (base de teste): o código por SMS tem a finalidade "compra".
alter table public.codigos_telefone drop constraint if exists codigos_telefone_finalidade_check;
alter table public.codigos_telefone add constraint codigos_telefone_finalidade_check
  check (finalidade = any (array['registo','reposicao','compra']));
