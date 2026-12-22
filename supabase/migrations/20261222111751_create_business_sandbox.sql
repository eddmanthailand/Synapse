-- Private test data; never shared with owner accounts.
create table public.business_form_sandbox (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.business_form_sandbox enable row level security;
revoke all on public.business_form_sandbox from public, anon, authenticated;
grant select, insert, update on public.business_form_sandbox to authenticated;
create policy "Admin reads own sandbox" on public.business_form_sandbox for select to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin inserts own sandbox" on public.business_form_sandbox for insert to authenticated
  with check (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin updates own sandbox" on public.business_form_sandbox for update to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid)
  with check (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
