-- Extend physical quota to private chat attachments and generated owner images; existing objects retained.
create or replace function public.owner_storage_summary(p_owner uuid)
returns table(used_bytes bigint,limit_bytes bigint,held_bytes bigint)
language sql stable security definer set search_path='' as $$
 select coalesce((select sum(case when (o.metadata->>'size') ~ '^[0-9]{1,15}$' then (o.metadata->>'size')::bigint else 50000000 end) from storage.objects o where o.bucket_id in ('business-sandbox-logos','business-sandbox-catalog-images','business-sandbox-job-evidence','business-sandbox-web-chat-files','business-sandbox-owner-images') and split_part(o.name,'/',1)=p_owner::text),0)::bigint,
 coalesce((select l.limit_bytes from public.owner_storage_limits l where l.owner_id=p_owner),50000000),
 coalesce((select sum(r.bytes) from public.owner_storage_reservations r where r.owner_id=p_owner and r.expires_at>now()),0)::bigint;
$$;
revoke all on function public.owner_storage_summary(uuid) from public,anon,authenticated;
grant execute on function public.owner_storage_summary(uuid) to service_role;
