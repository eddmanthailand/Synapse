-- Private evidence objects; exclusively accessed by the owner-authenticated Worker.
-- The quota summary MUST include this bucket before enabling uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('business-sandbox-job-evidence','business-sandbox-job-evidence',false,10000000,
 array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
-- No authenticated/anon storage policies are granted for this private bucket.
