-- DRAFT: first-owner published catalog Web Chat, separately reviewed before migration.
create table if not exists public.web_chat_customers (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 line_user_id text not null, display_name text not null, waiting boolean not null default false,
 created_at timestamptz not null default now(), unique(owner_id,line_user_id), unique(owner_id,id)
);
create table if not exists public.web_chat_sessions (
 token_hash text primary key, owner_id uuid not null, customer_id uuid not null,
 expires_at timestamptz not null,
 foreign key(owner_id,customer_id) references public.web_chat_customers(owner_id,id) on delete cascade
);
create table if not exists public.web_chat_messages (
 id uuid primary key, owner_id uuid not null, customer_id uuid not null,
 author text not null check(author in ('customer','ai','owner','system')),
 body text not null check(char_length(body) between 1 and 8000),
 created_at timestamptz not null default now(),
 foreign key(owner_id,customer_id) references public.web_chat_customers(owner_id,id) on delete cascade
);
create index if not exists web_chat_history on public.web_chat_messages(owner_id,customer_id,created_at desc);
create index if not exists web_chat_rate on public.web_chat_messages(owner_id,created_at desc) where author='customer';
alter table public.web_chat_customers enable row level security;
alter table public.web_chat_sessions enable row level security;
alter table public.web_chat_messages enable row level security;
revoke all on public.web_chat_customers,public.web_chat_sessions,public.web_chat_messages from anon,authenticated;
grant select,insert,update,delete on public.web_chat_customers,public.web_chat_sessions,public.web_chat_messages to service_role;
-- Serialize owner-wide checks, including simultaneous customers. Idempotent message IDs.
create or replace function public.web_chat_accept(p_owner uuid,p_customer uuid,p_id uuid,p_body text)
returns text language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('web-chat:'||p_owner::text,0));
 if exists(select 1 from public.web_chat_messages where id=p_id) then return 'duplicate'; end if;
 if (select count(*) from public.web_chat_messages where owner_id=p_owner and author='customer' and created_at>now()-interval '24 hours') >= 150 then return 'limited'; end if;
 if (select count(*) from public.web_chat_messages where owner_id=p_owner and customer_id=p_customer and author='customer' and created_at>now()-interval '1 minute') >= 3 then return 'limited'; end if;
 insert into public.web_chat_messages(id,owner_id,customer_id,author,body) values(p_id,p_owner,p_customer,'customer',p_body);
 return 'accepted';
end;
$$;
revoke all on function public.web_chat_accept(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.web_chat_accept(uuid,uuid,uuid,text) to service_role;
-- Draft only; review and apply after first-owner CRM deployment is confirmed.
create table public.synapse_test_customers (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null check(length(btrim(display_name)) between 1 and 200),
 phone text check(length(phone)<=100),
 email text check(length(email)<=254),
 company text check(length(company)<=200),
 notes text check(length(notes)<=1000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(owner_id,id)
);
create index synapse_test_customers_owner_idx on public.synapse_test_customers(owner_id,created_at desc);
create table public.synapse_test_customer_identities(
 owner_id uuid not null,
 customer_id uuid not null,
 channel text not null check(channel in ('line','web')),
 identity_key text not null check(length(identity_key) between 1 and 100),
 linked_at timestamptz not null default now(),
 primary key(owner_id,channel,identity_key),
 foreign key(owner_id,customer_id) references public.synapse_test_customers(owner_id,id) on delete cascade
);
create table public.synapse_test_customer_imports(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 rows jsonb not null check(jsonb_typeof(rows)='array' and jsonb_array_length(rows) between 1 and 100),
 expires_at timestamptz not null default now()+interval '15 minutes',
 consumed_at timestamptz
);
alter table public.synapse_test_customers enable row level security;
alter table public.synapse_test_customer_identities enable row level security;
alter table public.synapse_test_customer_imports enable row level security;
revoke all on public.synapse_test_customers,public.synapse_test_customer_identities,public.synapse_test_customer_imports from public,anon,authenticated;
grant select on public.synapse_test_customers,public.synapse_test_customer_identities to authenticated;
grant select,insert,update,delete on public.synapse_test_customers,public.synapse_test_customer_identities,public.synapse_test_customer_imports to service_role;
create policy "Read own customers" on public.synapse_test_customers for select to authenticated using((select auth.uid())=owner_id);
create policy "Read own customer links" on public.synapse_test_customer_identities for select to authenticated using((select auth.uid())=owner_id);
create function public.crm_phone_key(val text) returns text language sql immutable security invoker set search_path='' as $$
 select case when n like '0066%' then '0'||substr(n,5) when n like '66%' and length(n)>=10 then '0'||substr(n,3) else n end
 from (select regexp_replace(coalesce(val,''),'[^0-9]','','g') n) s;
$$;
create function public.crm_text_key(val text) returns text language sql immutable security invoker set search_path='' as $$
 select lower(btrim(regexp_replace(normalize(coalesce(val,''),NFKC),'[[:space:]]+',' ','g')));
$$;
create function public.crm_confirm_customer_import(p_owner uuid,p_preview uuid,p_indices integer[]) returns setof public.synapse_test_customers
 language plpgsql security invoker set search_path='' as $$
 declare snapshot jsonb; entry jsonb; candidate jsonb; saved public.synapse_test_customers%rowtype; idx integer;
 begin
 if cardinality(p_indices) is null or cardinality(p_indices)<1 or cardinality(p_indices)>100
  or cardinality(p_indices)<>(select count(distinct el) from unnest(p_indices) el) then raise exception 'invalid selections'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,87113));
 select rows into snapshot from public.synapse_test_customer_imports
  where owner_id=p_owner and id=p_preview and consumed_at is null and expires_at>now() for update;
 if snapshot is null then raise exception 'preview expired'; end if;
 foreach idx in array p_indices loop
  if idx<0 or idx>=jsonb_array_length(snapshot) then raise exception 'invalid selection'; end if;
  entry:=snapshot -> idx; candidate:=entry->'customer';
  if entry->>'status' <> 'new' then raise exception 'not a new customer'; end if;
  if exists(select from public.synapse_test_customers c where c.owner_id=p_owner and (
   public.crm_text_key(c.display_name)=public.crm_text_key(candidate->>'display_name') or
   (public.crm_text_key(c.company)<>'' and public.crm_text_key(c.company)=public.crm_text_key(candidate->>'company')) or
   (public.crm_phone_key(c.phone)<>'' and public.crm_phone_key(c.phone)=public.crm_phone_key(candidate->>'phone')) or
   (public.crm_text_key(c.email)<>'' and public.crm_text_key(c.email)=public.crm_text_key(candidate->>'email'))))
   then raise exception 'customer changed since preview'; end if;
  insert into public.synapse_test_customers(owner_id,display_name,phone,email,company,notes)
   values(p_owner,candidate->>'display_name',candidate->>'phone',candidate->>'email',candidate->>'company',candidate->>'notes') returning * into saved;
  return next saved;
 end loop;
 -- Clear raw PII from used preview immediately and prevent replay.
 delete from public.synapse_test_customer_imports where id=p_preview and owner_id=p_owner;
 return;
 end;
$$;
revoke all on function public.crm_phone_key(text),public.crm_text_key(text),public.crm_confirm_customer_import(uuid,uuid,integer[]) from public,anon,authenticated;
grant execute on function public.crm_phone_key(text),public.crm_text_key(text),public.crm_confirm_customer_import(uuid,uuid,integer[]) to service_role;
-- Link both proven identities of the same LINE Login user in one transaction.
-- Verify web_chat_customers draft schema is applied before invoking this function.
create function public.crm_link_customer_identity(p_owner uuid,p_customer uuid,p_channel text,p_key text) returns void
 language plpgsql security invoker set search_path='' as $$
 declare proven_line text; proven_web uuid;
 begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,87113));
 if not exists(select from public.synapse_test_customers where owner_id=p_owner and id=p_customer) then raise exception 'customer not found'; end if;
 if p_channel='web' then
  select id,line_user_id into proven_web,proven_line from public.web_chat_customers where owner_id=p_owner and id=p_key::uuid;
  if proven_line is null then raise exception 'identity not verified'; end if;
 elsif p_channel='line' then
  select id,line_user_id into proven_web,proven_line from public.web_chat_customers where owner_id=p_owner and line_user_id=p_key;
  if proven_line is null then
   if not exists(select from public.line_test_inbox where owner_id=p_owner and line_user_id=p_key) then raise exception 'identity not verified'; end if;
   proven_line:=p_key;
  end if;
 else raise exception 'invalid channel';
 end if;
 if exists(select from public.synapse_test_customer_identities where owner_id=p_owner and customer_id<>p_customer and
    ((channel='line' and identity_key=proven_line) or (channel='web' and identity_key=proven_web::text))) then
   raise exception 'identity linked elsewhere';
 end if;
 insert into public.synapse_test_customer_identities(owner_id,customer_id,channel,identity_key)
 values(p_owner,p_customer,'line',proven_line) on conflict do nothing;
 if proven_web is not null then
  insert into public.synapse_test_customer_identities(owner_id,customer_id,channel,identity_key)
  values(p_owner,p_customer,'web',proven_web::text) on conflict do nothing;
 end if;
 end;
$$;
revoke all on function public.crm_link_customer_identity(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.crm_link_customer_identity(uuid,uuid,text,text) to service_role;
-- DRAFT, apply only AFTER web_chat.sql and owner_customer_registry.sql.
-- Called server-side only after LINE has verified the customer identity.
create or replace function public.crm_associate_verified_web(p_owner uuid,p_web uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare
 proven_line text; proven_name text; line_crm uuid; web_crm uuid; linked_crm uuid;
begin
 -- Use precisely the CRM registry's locking namespace, serializing imports and manual links.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,87113));
 select line_user_id,display_name into proven_line,proven_name
   from public.web_chat_customers where owner_id=p_owner and id=p_web;
 if proven_line is null or proven_line !~ '^U[0-9a-fA-F]{32}$' then return 'unverified'; end if;
 select customer_id into line_crm from public.synapse_test_customer_identities
   where owner_id=p_owner and channel='line' and identity_key=proven_line;
 select customer_id into web_crm from public.synapse_test_customer_identities
   where owner_id=p_owner and channel='web' and identity_key=p_web::text;
 if line_crm is not null and web_crm is not null and line_crm<>web_crm then return 'pending_conflict'; end if;
 linked_crm:=coalesce(line_crm,web_crm);
 if linked_crm is null then
  -- An offline customer with the same display name is only a possible match, never an identity proof.
  if exists(select 1 from public.synapse_test_customers c where c.owner_id=p_owner
    and public.crm_text_key(c.display_name)=public.crm_text_key(proven_name))
  then return 'pending_match'; end if;
  insert into public.synapse_test_customers(owner_id,display_name)
  values(p_owner,left(btrim(proven_name),200)) returning id into linked_crm;
 end if;
 -- Reuse the registry's proven-identity RPC; existing distinct CRM notes/profile stay unchanged.
 perform public.crm_link_customer_identity(p_owner,linked_crm,'web',p_web::text);
 return 'linked';
end; $$;
revoke all on function public.crm_associate_verified_web(uuid,uuid) from public,anon,authenticated;
grant execute on function public.crm_associate_verified_web(uuid,uuid) to service_role;
-- Draft only. Apply AFTER CRM registry. First owner pilot; service-role-only write RPC.
create table public.synapse_test_job_sequences (
 owner_user_id uuid primary key references auth.users(id), next_number bigint not null default 1 check(next_number>0)
);
create table public.synapse_test_jobs (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id),
 customer_id uuid not null references public.synapse_test_customers(id),
 customer_name text not null,
 conversation_ref text,
 job_number text,
 request_id uuid not null,
 narrative text not null,
 quantity integer not null check(quantity>0),
 unit text not null,
 total_satang bigint check(total_satang>=0),
 due_date date,
 status text not null default 'request' check(status in ('request','quoted','confirmed','in_progress','ready','delivered','cancelled')),
 steps jsonb not null default '[]'::jsonb,
 payments jsonb not null default '[]'::jsonb,
 events jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(owner_user_id,job_number),
 unique(owner_user_id,request_id),
 check (job_number is not null or status in ('request','quoted','cancelled'))
);
create index synapse_jobs_owner_due on public.synapse_test_jobs(owner_user_id,due_date);
create index synapse_jobs_owner_customer on public.synapse_test_jobs(owner_user_id,customer_id);
alter table public.synapse_test_jobs enable row level security;
alter table public.synapse_test_job_sequences enable row level security;
revoke all on public.synapse_test_jobs, public.synapse_test_job_sequences from public, anon, authenticated;
grant select,insert,update on public.synapse_test_jobs, public.synapse_test_job_sequences to service_role;

create or replace function public.owner_job_mutate(p_owner uuid,p_action text,p_payload jsonb)
returns public.synapse_test_jobs
language plpgsql security invoker set search_path='' as $$
declare j public.synapse_test_jobs%rowtype; n bigint; customer public.synapse_test_customers%rowtype;
begin
 if p_action in ('create_request','edit_details') then
  select * into strict customer from public.synapse_test_customers where id=(p_payload->>'customer_id')::uuid and owner_id=p_owner;
  if nullif(p_payload->>'conversation_ref','') is not null and not exists(select 1 from public.synapse_test_customer_identities where owner_id=p_owner and customer_id=customer.id and channel||':'||identity_key=p_payload->>'conversation_ref') then raise exception 'Chat identity not linked to customer';end if;
 end if;
 if p_action='create_request' then
  insert into public.synapse_test_jobs(owner_user_id,customer_id,customer_name,conversation_ref,narrative,quantity,unit,total_satang,due_date,request_id)
  values(p_owner,customer.id,customer.display_name,p_payload->>'conversation_ref',p_payload->>'narrative',(p_payload->>'quantity')::integer,p_payload->>'unit',(p_payload->>'total_satang')::bigint,(p_payload->>'due_date')::date,(p_payload->>'request_id')::uuid) on conflict(owner_user_id,request_id) do nothing returning * into j;
  if not found then select * into strict j from public.synapse_test_jobs where owner_user_id=p_owner and request_id=(p_payload->>'request_id')::uuid;end if;
  return j;
 end if;
 select * into strict j from public.synapse_test_jobs where id=(p_payload->>'id')::uuid and owner_user_id=p_owner for update;
 if j.updated_at<>(p_payload->>'expected_updated_at')::timestamptz then raise exception 'Stale job';end if;
 case p_action
 when 'edit_details' then
  if j.status not in ('request','quoted') then raise exception 'Confirmed snapshot immutable'; end if;
  j.customer_id=customer.id; j.customer_name=customer.display_name; j.conversation_ref=p_payload->>'conversation_ref'; j.narrative=p_payload->>'narrative';j.quantity=(p_payload->>'quantity')::integer;j.unit=p_payload->>'unit';j.total_satang=(p_payload->>'total_satang')::bigint;j.due_date=(p_payload->>'due_date')::date;j.status='request';
 when 'mark_quoted' then
  if j.status not in ('request','quoted') or j.total_satang is null then raise exception 'Quote incomplete'; end if;
  j.status='quoted';
 when 'confirm_order' then
  if j.status <> 'quoted' or j.total_satang is null or j.job_number is not null then raise exception 'Confirm only a complete quote'; end if;
  insert into public.synapse_test_job_sequences(owner_user_id,next_number) values(p_owner,2)
  on conflict(owner_user_id) do update set next_number=public.synapse_test_job_sequences.next_number+1 returning next_number-1 into n;
  j.job_number='JOB-'||lpad(n::text,greatest(6,length(n::text)),'0'); j.status='confirmed';
 when 'set_status' then
  if j.status='cancelled' or (j.job_number is null and p_payload->>'status'<>'cancelled') then raise exception 'Invalid transition'; end if;
  j.status=p_payload->>'status';
 when 'add_event' then
  j.events=j.events||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'at',now(),'message',p_payload->>'message','visibility',p_payload->>'visibility','evidence',p_payload->'evidence'));
 when 'add_step' then
  if j.job_number is null then raise exception 'No job'; end if;
  if exists(select 1 from jsonb_array_elements(j.steps) s where lower(s->>'assignee')=lower(p_payload->>'assignee') and lower(s->>'step')=lower(p_payload->>'step')) then raise exception 'Duplicate step'; end if;
  j.steps=j.steps||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'assignee',p_payload->>'assignee','step',p_payload->>'step','done',false));
 when 'set_step_done' then
  if not exists(select 1 from jsonb_array_elements(j.steps) s where s->>'id'=p_payload->>'step_id') then raise exception 'Missing step';end if;
  select jsonb_agg(case when s->>'id'=p_payload->>'step_id' then jsonb_set(s,'{done}',p_payload->'done') else s end order by ord) into j.steps from jsonb_array_elements(j.steps) with ordinality as q(s,ord);
 when 'add_payment' then
  if j.job_number is null then raise exception 'No job';end if;
  j.payments=j.payments||jsonb_build_array((p_payload-'id')||jsonb_build_object('id',gen_random_uuid()));
 when 'verify_payment' then
  if not exists(select 1 from jsonb_array_elements(j.payments) s where s->>'id'=p_payload->>'payment_id') then raise exception 'Missing payment';end if;
  select jsonb_agg(case when s->>'id'=p_payload->>'payment_id' then jsonb_set(s,'{verified}','true') else s end order by ord) into j.payments from jsonb_array_elements(j.payments) with ordinality as q(s,ord);
 else raise exception 'Invalid action';
 end case;
 update public.synapse_test_jobs set customer_id=j.customer_id,customer_name=j.customer_name,conversation_ref=j.conversation_ref,job_number=j.job_number,narrative=j.narrative,quantity=j.quantity,unit=j.unit,total_satang=j.total_satang,due_date=j.due_date,status=j.status,steps=j.steps,payments=j.payments,events=j.events,updated_at=now() where id=j.id and owner_user_id=p_owner returning * into j;
 return j;
end $$;
revoke all on function public.owner_job_mutate(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.owner_job_mutate(uuid,text,jsonb) to service_role;
-- Private evidence objects; exclusively accessed by the owner-authenticated Worker.
-- The quota summary MUST include this bucket before enabling uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('business-sandbox-job-evidence','business-sandbox-job-evidence',false,10000000,
 array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
-- No authenticated/anon storage policies are granted for this private bucket.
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
alter table public.owner_assistant_messages drop constraint if exists owner_assistant_messages_target_path_check;
alter table public.owner_assistant_messages add constraint owner_assistant_messages_target_path_check
  check(target_path in ('/admin/customer-chat-preview','/admin/business-form-preview','/admin/business-catalog-preview','/admin/owner-assistant-mobile','/admin/jobs-preview','/admin/web-chat'));
