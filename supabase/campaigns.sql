-- Tabela de campanhas / cupons promocionais
-- Execute no SQL Editor do seu Supabase

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  bonus_credits integer not null default 1,
  active boolean not null default true,
  uses integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.campaigns enable row level security;

create policy "Somente servidor em campaigns"
  on public.campaigns
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
