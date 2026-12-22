-- Additive cutover: keep the previous test table as history and copy its first
-- manufacturing profile intact. Do not deploy the new code before this migration.
create table public.business_form_template_sandbox (
  owner_id uuid not null references auth.users(id) on delete cascade,
  template_id text not null check (template_id in ('make-to-order','projects','classes','services','accommodation','rentals')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (owner_id, template_id)
);
alter table public.business_form_template_sandbox enable row level security;
revoke all on public.business_form_template_sandbox from public, anon, authenticated;
grant select, insert, update on public.business_form_template_sandbox to authenticated;
create policy "Admin reads own template sandbox" on public.business_form_template_sandbox for select to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin inserts own template sandbox" on public.business_form_template_sandbox for insert to authenticated
  with check (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin updates own template sandbox" on public.business_form_template_sandbox for update to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid)
  with check (owner_id = (select auth.uid()) and owner_id = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
insert into public.business_form_template_sandbox (owner_id, template_id, data, updated_at)
select owner_id, 'make-to-order', data, updated_at from public.business_form_sandbox
on conflict (owner_id, template_id) do nothing;
