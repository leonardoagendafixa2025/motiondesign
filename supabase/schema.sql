-- Schema do MotionFlyer Studio para Supabase
-- Execute no SQL Editor do seu projeto Supabase

create table if not exists public.flyer_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  config jsonb not null,
  original_url text,
  video_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.flyer_projects enable row level security;

-- Leitura pública dos projetos publicados (ajuste conforme sua regra de auth)
create policy "Leitura publica de projetos"
  on public.flyer_projects
  for select
  using (true);

-- Escrita permitida via service role / admin autenticado
create policy "Escrita para usuarios autenticados"
  on public.flyer_projects
  for all
  using (auth.role() = 'authenticated' or auth.role() = 'service_role')
  with check (auth.role() = 'authenticated' or auth.role() = 'service_role');

-- Bucket sugerido no Supabase Storage: flyer-assets (público para leitura de PNGs/MP4s)
