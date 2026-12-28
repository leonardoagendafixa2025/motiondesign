-- Controle de 1 vídeo grátis + créditos pagos (pacotes) + saldo em carteira (R$)
-- Execute no SQL Editor do seu Supabase (ocupa menos de 1 KB por usuário)

create table if not exists public.usage_quotas (
  id uuid primary key default gen_random_uuid(),
  ip_hash text unique not null,
  device_hash text,
  free_used boolean not null default false,
  paid_credits integer not null default 0,
  wallet_cents integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_usage_quotas_device_hash on public.usage_quotas(device_hash);

create table if not exists public.payment_orders (
  order_nsu text primary key,
  ip_hash text not null,
  device_hash text,
  amount_cents integer not null default 300,
  order_type text not null default 'credits',
  credits_to_add integer not null default 1,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- Caso as tabelas já existam, rode estas 3 linhas no SQL Editor:
-- alter table public.usage_quotas add column if not exists wallet_cents integer not null default 0;
-- alter table public.payment_orders add column if not exists order_type text not null default 'credits';
-- alter table public.payment_orders add column if not exists credits_to_add integer not null default 1;

alter table public.usage_quotas enable row level security;
alter table public.payment_orders enable row level security;

-- Bloqueia acesso direto pelo navegador: apenas o servidor (service role) lê e escreve
create policy "Somente servidor em usage_quotas"
  on public.usage_quotas
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create policy "Somente servidor em payment_orders"
  on public.payment_orders
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
