-- Separate catalog data from business profile data and other template types.
create table public.business_catalog_template_sandbox (
  owner_id uuid not null references auth.users(id) on delete cascade,
  template_id text not null check (template_id in ('make-to-order','projects','classes','services','accommodation','rentals')),
  data jsonb not null default '{"products":[],"materials":[]}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (owner_id, template_id)
);
alter table public.business_catalog_template_sandbox enable row level security;
revoke all on public.business_catalog_template_sandbox from public, anon, authenticated;
grant select, insert, update on public.business_catalog_template_sandbox to authenticated;
create policy "Admin reads own catalog sandbox" on public.business_catalog_template_sandbox for select to authenticated
  using (owner_id=(select auth.uid()) and owner_id='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin inserts own catalog sandbox" on public.business_catalog_template_sandbox for insert to authenticated
  with check (owner_id=(select auth.uid()) and owner_id='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
create policy "Admin updates own catalog sandbox" on public.business_catalog_template_sandbox for update to authenticated
  using (owner_id=(select auth.uid()) and owner_id='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid)
  with check (owner_id=(select auth.uid()) and owner_id='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid);
-- Private image assets for the Super Admin catalog preview only.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('business-sandbox-catalog-images','business-sandbox-catalog-images',false,5242880,
  array['image/png','image/jpeg','image/webp','application/octet-stream']::text[]);
create policy "Sandbox admin reads own catalog images" on storage.objects for select to authenticated
using (bucket_id='business-sandbox-catalog-images' and (select auth.uid())='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Sandbox admin uploads own catalog images" on storage.objects for insert to authenticated
with check (bucket_id='business-sandbox-catalog-images' and (select auth.uid())='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Sandbox admin removes own failed catalog uploads" on storage.objects for delete to authenticated
using (bucket_id='business-sandbox-catalog-images' and (select auth.uid())='8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);
