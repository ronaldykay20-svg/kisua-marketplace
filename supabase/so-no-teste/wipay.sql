-- WiPay em modo simulado. SÓ na base de TESTE ("Zangu Teste").
create table if not exists public.wipay_pagamentos (
  id uuid primary key default gen_random_uuid(),
  referencia text not null unique,
  order_id uuid references public.orders(id) on delete cascade,
  user_id uuid,
  valor numeric(14,2) not null check (valor > 0),
  estado text not null default 'pendente' check (estado in ('pendente','aceite','recusado')),
  motivo text,
  processador text,
  wipay_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wipay_pagamentos_order on public.wipay_pagamentos (order_id);
alter table public.wipay_pagamentos enable row level security;
revoke all on public.wipay_pagamentos from anon, authenticated;
grant select on public.wipay_pagamentos to authenticated;
drop policy if exists wipay_dono_le on public.wipay_pagamentos;
create policy wipay_dono_le on public.wipay_pagamentos for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- Chaves temporárias: só o servidor as lê (sem políticas = ninguém do site)
create table if not exists public.wipay_segredos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('assinatura','autoteste')),
  valor text not null,
  expira_em timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.wipay_segredos enable row level security;
revoke all on public.wipay_segredos from anon, authenticated;

-- Chaves coladas na janela do painel (só de simulação). Sem políticas: só o servidor lê e escreve.
create table if not exists public.wipay_chaves (
  id int primary key default 1 check (id = 1),
  client_id text not null,
  client_secret text not null,
  updated_at timestamptz not null default now()
);
alter table public.wipay_chaves enable row level security;
revoke all on public.wipay_chaves from anon, authenticated;
