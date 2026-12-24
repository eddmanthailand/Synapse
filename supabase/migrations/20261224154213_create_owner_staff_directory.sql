create table public.synapse_test_owner_staff (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  team_name text not null check (char_length(btrim(team_name)) between 1 and 100 and btrim(team_name)=team_name),
  person_name text not null check (char_length(btrim(person_name)) between 1 and 100 and btrim(person_name)=person_name),
  work_type text not null check (work_type in ('cutting','sewing','packing','shipping','other')),
  enabled boolean not null default true,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create unique index synapse_test_staff_owner_team_unique on public.synapse_test_owner_staff(owner_id, lower(team_name));
alter table public.synapse_test_owner_staff enable row level security;
revoke all on public.synapse_test_owner_staff from public, anon, authenticated, service_role;
grant select, insert, update on public.synapse_test_owner_staff to service_role;
comment on table public.synapse_test_owner_staff is 'Owner-scoped directory of internal team names and responsible people only; no authentication accounts, invites, or employee permissions. Server-only via test owner guard.';
