-- Tabela de contas (e-mail + senha, sem confirmação por e-mail)
-- Execute no SQL Editor do seu Supabase

create table if not exists public.user_accounts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  phone text,
  password_hash text not null,
  ip_hash text,
  device_hash text,
  telegram_chat_id text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

-- Caso a tabela já exista, adicione as colunas com:
-- alter table public.user_accounts add column if not exists telegram_chat_id text;
-- alter table public.user_accounts add column if not exists phone text;

alter table public.user_accounts enable row level security;

create policy "Somente servidor em user_accounts"
  on public.user_accounts
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
