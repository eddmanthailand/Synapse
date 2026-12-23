# Owner file-storage quota (first-owner slice)

- 50,000,000 bytes (50 decimal MB) shared per owner across all sandbox templates and the current private logo/catalog-image buckets. Original, small/display WebP, and optional LINE JPEG variants are each counted at their actual stored size. Text in the business database is not charged.
- Owner endpoint returns only the integer remaining percentage, rounded down and clamped to 0–100. It is private, uncached, and restricted to the authenticated first owner. Green >20%, yellow 6–20%, red 0–5%.
- A per-owner advisory lock serializes reservations. Existing Storage object metadata and unexpired reservations are counted before accepting a new upload. Counting an in-flight upload both as a stored object and a reservation may temporarily understate remaining capacity; this is intentional to avoid exceeding the quota. Failed releases expire after one hour. Missing/invalid metadata is charged conservatively. The lease must always exceed the maximum bounded upload duration.
- Both upload paths reserve the complete batch before attempting Storage writes, use the server-only scoped service-role client, clean up partial upload failures, and release the reservation. If a business-profile write fails, verify the new logo is unreferenced before deleting uploaded objects (a network failure may occur after the database committed). Uncertain/failed cleanup is still counted.
- Published catalog image reads retain the existing authorization/publication checks and do not require reservations.
- Future chat/job evidence uploads must be added to the counted bucket allowlist and use the same server-side reservation gate before being enabled. Text remains separate. Existing logo removal/replacement and unsaved catalog assets do not automatically reclaim old bytes; safe reference-aware reclamation is a separate feature. Do not silently delete historical objects.
- Present implementation is first-owner only, not a generalized multi-tenant provisioning interface.

## Staged release (not yet executed by this slice)

1. Verify actual owner object inventory and current policies read-only. Verify SQL in a disposable PostgreSQL/Supabase test environment.
2. Apply `supabase/drafts/owner_storage_quota.sql` as a tracked migration; deploy quota-aware worker with server secret already configured. Test authenticated summary, upload and the public reader. No direct upload should be enabled in future clients.
3. Once the new worker is verified and prior upload requests are drained, apply `supabase/drafts/owner_storage_quota_enforce.sql` to remove the two legacy authenticated INSERT policies. Keep GET/DELETE policies as they are.
4. Verify direct authenticated INSERT is rejected, permitted uploads work, reservation concurrency prevents exceeding the owner limit, and public catalog images still render. Use synthetic test files only; no production assets need deletion. Avoid testing direct uploads against a live owner's real files.
5. Promotion/rollback must account for the policy cutover: an older worker relying on authenticated direct uploads will not function after the two policies have been removed. Do not restore permissive policies without an explicit rollback decision.

## Verification

`cd web && node --test scripts/owner-storage.test.mjs`: 11/11 passed; route tests bundle production code with mock database/auth/Storage clients, exercising percentage calculation, denial and successful uploads, all image variants, partial/failed cleanup, authorization, no-charge text-only saves, published image reads, and summary errors. Actual PostgreSQL locking, Supabase RLS cutover, authenticated production upload and browser rendering remain unverified; no live SQL changes, deployment, or customer-file changes were made by this slice.
