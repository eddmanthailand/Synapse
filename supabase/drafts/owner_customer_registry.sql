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
