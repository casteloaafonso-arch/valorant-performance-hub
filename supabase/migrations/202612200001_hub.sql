-- Executar depois de schema.sql. Migração aditiva; não elimina dados existentes.
create table if not exists public.sync_status (
 user_id uuid not null references auth.users(id), provider text not null,
 last_attempt timestamptz, last_success timestamptz, error text, payload jsonb,
 primary key(user_id,provider)
);
alter table public.sync_status enable row level security;
create policy "Own sync status" on public.sync_status for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create table if not exists public.hub_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.hub_backups enable row level security;
create policy "Own hub backup" on public.hub_backups for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create table if not exists public.integration_cache (
 user_id uuid not null references auth.users(id) on delete cascade, request_url text not null,
 payload jsonb not null, created_at timestamptz not null default now(), primary key(user_id, request_url)
);
alter table public.integration_cache enable row level security;
-- Apenas service_role lê/escreve cache e limites. Nunca conceder acesso anon/authenticated.
create table if not exists public.sync_rate_limits (
 user_id uuid not null, scope text not null, bucket timestamptz not null, requests integer not null,
 primary key(user_id, scope, bucket)
);
alter table public.sync_rate_limits enable row level security;
create or replace function public.consume_sync_limit(p_user uuid, p_scope text, p_limit integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
 insert into sync_rate_limits values(p_user,p_scope,date_trunc('minute',now()),1)
 on conflict(user_id,scope,bucket) do update set requests=sync_rate_limits.requests+1 returning requests into n;
 delete from sync_rate_limits where bucket < now()-interval '1 day';
 return n <= p_limit;
end $$;
revoke all on function public.consume_sync_limit(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.consume_sync_limit(uuid,text,integer) to service_role;
alter table public.training_sessions add column if not exists metadata jsonb not null default '{}';
alter table public.training_sessions add column if not exists updated_at timestamptz not null default now();
alter table public.kovaaks_runs add column if not exists duration_seconds numeric check(duration_seconds > 0);
create index if not exists kovaaks_runs_user_date on public.kovaaks_runs(user_id,played_at);
create index if not exists training_sessions_user_date on public.training_sessions(user_id,scheduled_date);
create index if not exists praccs_user_date on public.praccs(user_id,scheduled_date);
create table if not exists public.valorant_matches (
 user_id uuid not null references auth.users(id), match_id text not null,
 payload jsonb not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(user_id,match_id)
);
alter table public.valorant_matches enable row level security;
create policy "Own matches" on public.valorant_matches for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create table if not exists public.rr_history (
 user_id uuid not null references auth.users(id), fetched_at timestamptz not null,
 rank text not null, rr integer not null, primary key(user_id,fetched_at)
);
alter table public.rr_history enable row level security;
create policy "Own RR" on public.rr_history for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create or replace function public.upsert_imported_pracc(p_user uuid,p_id text,p_opponent text,p_date date,p_time text,p_format text,p_status text,p_duration integer,p_maps jsonb,p_notes text)
returns void language plpgsql security definer set search_path=public as $$
begin
 insert into praccs(id,user_id,opponent,scheduled_date,scheduled_time,format,status,maps,team_goal)
 values('external_'||p_id,p_user,p_opponent,p_date,p_time,p_format,p_status,p_maps,p_notes)
 on conflict(id,user_id) do update set opponent=excluded.opponent,scheduled_date=excluded.scheduled_date,scheduled_time=excluded.scheduled_time,format=excluded.format,status=excluded.status,maps=excluded.maps;
 insert into training_sessions(id,user_id,title,category,scheduled_date,scheduled_time,duration_minutes,completed,notes,metadata)
 values('pracc_'||p_id,p_user,'Pracc vs '||p_opponent,'scrim',p_date,p_time,p_duration,p_status='Concluída',p_notes,jsonb_build_object('externalId',p_id,'cancelled',p_status='Cancelada','source','pracc'))
 on conflict(id,user_id) do update set title=excluded.title,scheduled_date=excluded.scheduled_date,scheduled_time=excluded.scheduled_time,duration_minutes=excluded.duration_minutes,completed=excluded.completed,metadata=excluded.metadata,updated_at=now();
end $$;
revoke all on function public.upsert_imported_pracc(uuid,text,text,date,text,text,text,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.upsert_imported_pracc(uuid,text,text,date,text,text,text,integer,jsonb,text) to service_role;
