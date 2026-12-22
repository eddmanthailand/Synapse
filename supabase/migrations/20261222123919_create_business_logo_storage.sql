-- Only the existing Super Admin sandbox may use this private bucket.
-- No public URLs or ordinary Owner access; tenant storage is a later slice.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-sandbox-logos','business-sandbox-logos',false,5242880,
  array['image/png','image/jpeg','image/webp','application/octet-stream']::text[]);

create policy "Sandbox admin may read own logo objects"
on storage.objects for select to authenticated
using (
  bucket_id = 'business-sandbox-logos'
  and (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Sandbox admin may upload own logo objects"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'business-sandbox-logos'
  and (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Required only to roll back partial uploads created in the same save attempt.
create policy "Sandbox admin may remove own logo objects"
on storage.objects for delete to authenticated
using (
  bucket_id = 'business-sandbox-logos'
  and (select auth.uid()) = '8f4c1ab0-7953-4203-b547-b5416dd36c71'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
