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
