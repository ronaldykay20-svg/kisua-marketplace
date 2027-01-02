-- Só no projecto de teste: com 5 unidades o site dizia «Apenas 5 restantes» em quase tudo.
-- O importador não recebe a quantidade verdadeira; isto é só o máximo que se deixa pedir.
alter table public.lojas_importadas alter column unidades set default 50;
update public.lojas_importadas set unidades = 50 where unidades = 5;
-- Depois: «Aplicar no site» em cada loja publicada.
