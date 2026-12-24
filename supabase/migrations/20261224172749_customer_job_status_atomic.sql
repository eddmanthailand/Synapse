-- Atomic, service-role-only snapshot and share for customer job public status.
-- Apply only after review; no customer messages are inserted by migration.
create table public.owner_job_status_share_receipts(
 owner_id uuid not null references auth.users(id), request_id uuid not null,
 job_id uuid not null, customer_id uuid not null, recipient_id uuid not null,
 job_version timestamptz not null, body text not null, created_at timestamptz not null default now(),
 primary key(owner_id,request_id)
);
alter table public.owner_job_status_share_receipts enable row level security;
revoke all on public.owner_job_status_share_receipts from public,anon,authenticated;
grant select,insert on public.owner_job_status_share_receipts to service_role;

-- One statement/snapshot: identity and job must agree at the same instant.
create function public.customer_job_public_lookup(p_owner uuid,p_channel text,p_identity text,p_job uuid default null,p_numbers text[] default '{}')
returns jsonb language sql stable security invoker set search_path='' as $$
 with identity as (
  select customer_id from public.synapse_test_customer_identities
  where owner_id=p_owner and channel=p_channel and identity_key=p_identity
  and p_channel in ('web','line')
 ), jobs as (
  select j.job_number,j.status,j.due_date
  from public.synapse_test_jobs j join identity i on i.customer_id=j.customer_id
  where j.owner_user_id=p_owner and j.job_number ~ '^JOB-[0-9]+$'
   and j.status not in ('request','quoted')
   and (p_job is null or j.id=p_job)
   and (coalesce(cardinality(p_numbers),0)=0 or j.job_number=any(p_numbers))
  order by j.job_number desc limit 11
 )
 select jsonb_build_object('kind',case when not exists(select 1 from identity) then 'unverified' when not exists(select 1 from jobs) then 'none' else 'matched' end,
 'rows',coalesce((select jsonb_agg(to_jsonb(jobs) order by job_number desc) from jobs),'[]'::jsonb));
$$;
revoke all on function public.customer_job_public_lookup(uuid,text,text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.customer_job_public_lookup(uuid,text,text,uuid,text[]) to service_role;

-- Owner-authorized preview only. Exact identity binding comes from the same snapshot.
create function public.owner_job_status_share_preview(p_owner uuid,p_job uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 with job as (
  select id,customer_id,job_number,status,due_date,updated_at from public.synapse_test_jobs
  where owner_user_id=p_owner and id=p_job and job_number ~ '^JOB-[0-9]+$' and status not in ('request','quoted')
 ), recipient as (
  select w.id from job j join public.synapse_test_customer_identities i
   on i.owner_id=p_owner and i.customer_id=j.customer_id and i.channel='web'
   join public.web_chat_customers w on w.owner_id=p_owner and w.id::text=i.identity_key
  where (select count(*) from public.synapse_test_customer_identities ii
    where ii.owner_id=p_owner and ii.customer_id=j.customer_id and ii.channel='web')=1
 )
 select (select to_jsonb(job)||jsonb_build_object('recipient_id',(select id from recipient)) from job);
$$;
revoke all on function public.owner_job_status_share_preview(uuid,uuid) from public,anon,authenticated;
grant execute on function public.owner_job_status_share_preview(uuid,uuid) to service_role;

create function public.owner_job_status_share_send(p_owner uuid,p_request uuid,p_job uuid,p_customer uuid,p_recipient uuid,p_version timestamptz,p_body text,p_allow_new boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare prior public.owner_job_status_share_receipts%rowtype;
 j public.synapse_test_jobs%rowtype; mapped_key text; mapped_count integer; inserted uuid;
begin
 if p_owner is null or p_request is null or p_job is null or p_customer is null or p_recipient is null or p_version is null
  or p_body is null or length(p_body) not between 1 and 1500 then return 'invalid';end if;
 -- Same lock as every CRM association/link/import; precludes mapping phantoms.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,87113));
 select * into prior from public.owner_job_status_share_receipts where owner_id=p_owner and request_id=p_request;
 if found then
  if prior.job_id=p_job and prior.customer_id=p_customer and prior.recipient_id=p_recipient and prior.job_version=p_version and prior.body=p_body then return 'already_sent';end if;
  return 'request_conflict';
 end if;
 if not coalesce(p_allow_new,false) then return 'expired';end if;
 select * into j from public.synapse_test_jobs where owner_user_id=p_owner and id=p_job for update;
 if not found or j.customer_id is distinct from p_customer or j.updated_at is distinct from p_version
  or j.job_number is null or j.job_number !~ '^JOB-[0-9]+$' or j.status in ('request','quoted') then return 'stale';end if;
 -- One and only one verified Web identity, same previously confirmed recipient.
 select count(*),min(identity_key) into mapped_count,mapped_key
  from public.synapse_test_customer_identities where owner_id=p_owner and customer_id=p_customer and channel='web';
 if mapped_count<>1 or mapped_key<>p_recipient::text then return 'stale_recipient';end if;
 perform 1 from public.synapse_test_customer_identities where owner_id=p_owner and customer_id=p_customer and channel='web' and identity_key=mapped_key for share;
 if not found then return 'stale_recipient';end if;
 perform 1 from public.web_chat_customers where owner_id=p_owner and id=p_recipient for share;
 if not found then return 'stale_recipient';end if;
 -- Origin server signs the closed projection message/version/recipient; no arbitrary client body.
 insert into public.web_chat_messages(id,owner_id,customer_id,author,sender_actor_id,body)
 values(p_request,p_owner,p_recipient,'owner',p_owner,p_body)
 on conflict(id) do nothing returning id into inserted;
 if inserted is null then return 'request_conflict';end if;
 insert into public.owner_job_status_share_receipts(owner_id,request_id,job_id,customer_id,recipient_id,job_version,body)
 values(p_owner,p_request,p_job,p_customer,p_recipient,p_version,p_body);
 return 'sent';
end $$;
revoke all on function public.owner_job_status_share_send(uuid,uuid,uuid,uuid,uuid,timestamptz,text,boolean) from public,anon,authenticated;
grant execute on function public.owner_job_status_share_send(uuid,uuid,uuid,uuid,uuid,timestamptz,text,boolean) to service_role;
