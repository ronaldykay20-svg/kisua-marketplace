-- G-Pay Go. SÓ na base de TESTE ("Zangu Teste").
-- Atenção: a G-Pay não tem modo de teste; os pagamentos são a sério.
create table if not exists public.gpay_pagamentos (
  id uuid primary key default gen_random_uuid(),
  transaction_id text not null unique,
  order_id uuid references public.orders(id) on delete cascade,
  user_id uuid not null,
  metodo text not null check (metodo in ('multicaixa','reference')),
  telefone text not null,
  valor numeric(14,2) not null check (valor > 0),
  estado text not null default 'pendente' check (estado in ('pendente','pago','falhado')),
  motivo text,
  entidade text,
  referencia text,
  validade text,
  taxa numeric(14,2),
  gpay_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gpay_pagamentos_order on public.gpay_pagamentos (order_id);
alter table public.gpay_pagamentos enable row level security;
revoke all on public.gpay_pagamentos from anon, authenticated;
grant select on public.gpay_pagamentos to authenticated;
drop policy if exists gpay_dono_le on public.gpay_pagamentos;
create policy gpay_dono_le on public.gpay_pagamentos for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- Chaves coladas na janela do painel. Sem políticas: só o servidor lê e escreve.
create table if not exists public.gpay_chaves (
  id int primary key default 1 check (id = 1),
  api_key text not null,
  webhook_secret text,
  updated_at timestamptz not null default now()
);
alter table public.gpay_chaves enable row level security;
revoke all on public.gpay_chaves from anon, authenticated;
