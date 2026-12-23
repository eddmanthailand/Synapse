-- Test-owner quota for actual object storage bytes; no changes to existing objects.
-- Apply before quota-aware upload worker deployment; apply the separate
-- enforcement draft after cutover to block legacy direct authenticated inserts.
-- In-flight uploads can be counted both as objects and held bytes until release.
-- This intentionally favors a temporary conservative quota over oversubscription.
-- Lease exceeds the expected lifetime of these bounded image-upload requests.
-- Missing/invalid metadata is conservatively charged 50 MB.
create table public.owner_storage_limits (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 limit_bytes bigint not null default 50000000 check (limit_bytes>=0)
);
create table public.owner_storage_reservations (
 owner_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 bytes bigint not null check (bytes>0 and bytes<=20000000),
 expires_at timestamptz not null,
 primary key(owner_id,request_id)
);
alter table public.owner_storage_limits enable row level security;
alter table public.owner_storage_reservations enable row level security;
revoke all on public.owner_storage_limits,public.owner_storage_reservations from public,anon,authenticated;
grant select,insert,update,delete on public.owner_storage_limits,public.owner_storage_reservations to service_role;
create function public.owner_storage_summary(p_owner uuid)
returns table(used_bytes bigint,limit_bytes bigint,held_bytes bigint)
language sql stable security definer set search_path='' as $$
 select coalesce((select sum(case when (o.metadata->>'size') ~ '^[0-9]{1,15}$' then (o.metadata->>'size')::bigint else 50000000 end) from storage.objects o where o.bucket_id in ('business-sandbox-logos','business-sandbox-catalog-images','business-sandbox-job-evidence') and split_part(o.name,'/',1)=p_owner::text),0)::bigint,
 coalesce((select l.limit_bytes from public.owner_storage_limits l where l.owner_id=p_owner),50000000),
 coalesce((select sum(r.bytes) from public.owner_storage_reservations r where r.owner_id=p_owner and r.expires_at>now()),0)::bigint;
$$;
revoke all on function public.owner_storage_summary(uuid) from public,anon,authenticated;
grant execute on function public.owner_storage_summary(uuid) to service_role;
create function public.reserve_owner_storage(p_owner uuid,p_request uuid,p_bytes bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare s record;
begin
 if p_owner is null or p_request is null or p_bytes is null or p_bytes<=0 or p_bytes>20000000 then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,91384));
 delete from public.owner_storage_reservations where owner_id=p_owner and expires_at<=now();
 if exists(select 1 from public.owner_storage_reservations where owner_id=p_owner and request_id=p_request) then return false; end if;
 select * into s from public.owner_storage_summary(p_owner);
 if s.used_bytes+s.held_bytes+p_bytes>s.limit_bytes then return false;end if;
 insert into public.owner_storage_reservations(owner_id,request_id,bytes,expires_at) values(p_owner,p_request,p_bytes,now()+interval '1 hour');
 return true;
end
$$;
revoke all on function public.reserve_owner_storage(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.reserve_owner_storage(uuid,uuid,bigint) to service_role;
