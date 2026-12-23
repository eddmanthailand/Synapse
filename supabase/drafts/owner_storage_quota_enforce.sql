-- Apply only once the quota-aware worker is verified active and old upload
-- requests have drained. Existing authenticated GET/DELETE policies remain.
-- These two legacy INSERT policies would otherwise let direct Storage clients
-- bypass reserve_owner_storage entirely.
drop policy if exists "Sandbox admin may upload own logo objects" on storage.objects;
drop policy if exists "Sandbox admin uploads own catalog images" on storage.objects;
