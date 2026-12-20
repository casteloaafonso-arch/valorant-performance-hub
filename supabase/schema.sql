-- ============================================================
-- VALORANT PERFORMANCE HUB — Supabase Database Schema & RLS
-- Execute este ficheiro no SQL Editor do seu projeto Supabase.
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Perfil do jogador
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Jogador',
  riot_id text not null default 'Jogador#EU',
  region text not null default 'EU',
  current_rank text not null default 'N/D',
  current_rr integer not null default 0,
  target_rank text not null default 'Radiant',
  target_rr integer not null default 550,
  main_agent text not null default 'Fade',
  role text not null default 'Iniciador',
  weekly_target_minutes integer not null default 720,
  weekly_goal_title text not null default 'Reduzir overpeeks em rondas de vantagem e manter HS% acima de 32%',
  weekly_goal_checklist jsonb not null default '[]'::jsonb,
  sensitivity numeric(5,3) not null default 0.1,
  dpi integer not null default 1600,
  resolution text not null default '1920x1080 (16:9)',
  crosshair_code text not null default '0;P;c;5;h;0;f;0;0l;4;0o;2;0a;1;0f;0;1b;0',
  sound_enabled boolean not null default true,
  sound_volume numeric(3,2) not null default 0.70,
  updated_at timestamptz not null default now()
);

-- 2. Presets de Warmup (Ranked, Scrim, Tournament, Custom)
create table if not exists public.warmup_presets (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  mode text not null check (mode in ('ranked', 'scrim', 'tournament', 'custom')),
  description text default '',
  exercises jsonb not null default '[]'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- 3. Sessões de Treino & Calendário
create table if not exists public.training_sessions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null check (category in ('warmup', 'aim', 'deathmatch', 'vod', 'movement', 'utility', 'scrim', 'ranked')),
  scheduled_date date not null,
  scheduled_time text not null default '19:00',
  duration_minutes integer not null check (duration_minutes > 0),
  completed boolean not null default false,
  notes text default '',
  created_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- 4. VOD Reviews & Correção de Erros
create table if not exists public.vod_reviews (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  match_date date not null,
  map text not null,
  agent text not null,
  result text not null check (result in ('W', 'L', 'D')),
  score text not null,
  kills integer not null default 0,
  deaths integer not null default 0,
  assists integer not null default 0,
  hs_pct numeric(5,1) not null default 0,
  acs integer not null default 0,
  rr_delta integer not null default 0,
  mistakes text[] not null default '{}',
  notes text default '',
  action_rule text default '',
  vod_url text default '',
  created_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- 5. Evolução de Competências (snapshots periódicos)
create table if not exists public.skill_snapshots (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot_date date not null,
  static_clicking integer not null,
  dynamic_clicking integer not null,
  tracking integer not null,
  crosshair_placement integer not null,
  movement integer not null,
  game_sense integer not null,
  utility_comms integer not null,
  rr_total integer not null,
  hs_pct numeric(5,1) not null,
  kd_ratio numeric(4,2) not null,
  win_rate numeric(5,1) not null,
  primary key (id, user_id)
);

-- 6. Benchmarks KovaaK's
create table if not exists public.kovaaks_benchmarks (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario text not null,
  category text not null check (category in ('Static', 'Dynamic', 'Tracking', 'Switching')),
  current_score numeric(10,1) not null,
  target_score numeric(10,1) not null,
  unit text not null default 'pts',
  updated_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- 7. Histórico permanente de runs KovaaK's (acumula os últimos 10 da API + CSVs locais)
create table if not exists public.kovaaks_runs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario text not null,
  score numeric(10,1) not null,
  accuracy_pct numeric(5,1) default 0,
  hits integer default 0,
  misses integer default 0,
  kills integer default 0,
  avg_ttk numeric(6,3),
  played_at text not null,
  source text not null check (source in ('csv', 'api')),
  created_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- Ativar Row Level Security (RLS) em todas as tabelas
alter table public.profiles enable row level security;
alter table public.warmup_presets enable row level security;
alter table public.training_sessions enable row level security;
alter table public.vod_reviews enable row level security;
alter table public.skill_snapshots enable row level security;
alter table public.kovaaks_benchmarks enable row level security;
alter table public.kovaaks_runs enable row level security;

-- Políticas RLS: cada utilizador só lê e escreve os seus próprios dados
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own warmups" on public.warmup_presets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own sessions" on public.training_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own vods" on public.vod_reviews
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own skills" on public.skill_snapshots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own benchmarks" on public.kovaaks_benchmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own kovaaks runs" on public.kovaaks_runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 8. Praccs / Scrims da equipa (Krypto Gaming)
create table if not exists public.praccs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  opponent text not null,
  scheduled_date date not null,
  scheduled_time text not null default '21:00',
  format text not null check (format in ('Bo1', 'Bo2', 'Bo3')),
  status text not null default 'Agendada',
  maps jsonb not null default '[]'::jsonb,
  team_goal text default '',
  server text default 'EU',
  contact text default '',
  post_notes text default '',
  created_at timestamptz not null default now(),
  primary key (id, user_id)
);

-- 9. Diário Competitivo (5 perguntas pós-sessão)
create table if not exists public.journal_entries (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  session_type text not null,
  did_well text default '',
  biggest_mistake text default '',
  learned text default '',
  tomorrow_focus text default '',
  confidence integer default 3,
  focus integer default 3,
  created_at timestamptz not null default now(),
  primary key (id, user_id)
);

alter table public.praccs enable row level security;
alter table public.journal_entries enable row level security;

create policy "Users manage own praccs" on public.praccs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own journal" on public.journal_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Trigger automático para criar perfil no registo
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
