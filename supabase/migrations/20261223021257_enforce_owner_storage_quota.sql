-- Quota-aware worker confirmed live; preserve SELECT and DELETE policies.
drop policy if exists "Sandbox admin may upload own logo objects" on storage.objects;
drop policy if exists "Sandbox admin uploads own catalog images" on storage.objects;
