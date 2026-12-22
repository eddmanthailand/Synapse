create table public.platform_ai_model_settings (
  profile text primary key check (
    profile in ('owner_ai_admin', 'super_admin_ai_admin')
  ),
  model_id text not null,
  markup_multiplier numeric(8, 4),
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint platform_ai_model_markup_minimum
    check (markup_multiplier is null or markup_multiplier >= 1)
);

alter table public.platform_ai_model_settings enable row level security;

revoke all on public.platform_ai_model_settings from anon;
grant select, insert, update on public.platform_ai_model_settings to authenticated;

create policy "Super Admin can read AI model settings"
  on public.platform_ai_model_settings
  for select to authenticated
  using (
    (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
  );

create policy "Super Admin can insert AI model settings"
  on public.platform_ai_model_settings
  for insert to authenticated
  with check (
    (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
    and updated_by = (select auth.uid())
  );

create policy "Super Admin can update AI model settings"
  on public.platform_ai_model_settings
  for update to authenticated
  using (
    (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
  )
  with check (
    (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
    and updated_by = (select auth.uid())
  );
