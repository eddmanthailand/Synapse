-- First-owner credit accounting. No credit is granted, no AI request is sent by this migration.
-- Use integer millionths of THB for wallet entries; provider costs retain decimal USD precision.
create table public.ai_credit_test_rules (
  feature text primary key check (feature in ('chat_reply','chat_draft','chat_summary','owner_assistant','image')),
  multiplier numeric(12,6) not null check (multiplier > 0),
  thb_per_usd numeric(12,6) not null check (thb_per_usd > 0),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.ai_credit_test_ledger (
  owner_id uuid not null references auth.users(id),
  operation_id uuid not null,
  kind text not null check (kind in ('subscription','topup','adjustment','usage')),
  amount_microthb bigint not null check (amount_microthb <> 0 and (kind <> 'usage' or amount_microthb < 0)),
  created_at timestamptz not null default now(),
  primary key(owner_id,operation_id),
  check(kind not in ('subscription','topup') or amount_microthb > 0)
);
create table public.ai_credit_test_usage (
  owner_id uuid not null references auth.users(id),
  request_id uuid not null,
  feature text not null references public.ai_credit_test_rules(feature),
  model text not null check (length(model) between 1 and 200),
  provider text,
  generation_id text unique,
  reserved_microthb bigint not null check(reserved_microthb > 0),
  multiplier numeric(12,6) not null check(multiplier > 0),
  thb_per_usd numeric(12,6) not null check(thb_per_usd > 0),
  input_tokens bigint check(input_tokens >= 0),
  output_tokens bigint check(output_tokens >= 0),
  cached_tokens bigint check(cached_tokens >= 0),
  actual_cost_usd numeric(24,12) check(actual_cost_usd >= 0),
  charged_microthb bigint check(charged_microthb >= 0),
  status text not null default 'reserved' check(status in ('reserved','review','settled','released')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key(owner_id,request_id)
);
create index ai_credit_test_usage_pending_idx on public.ai_credit_test_usage(owner_id,status);
alter table public.ai_credit_test_rules enable row level security;
alter table public.ai_credit_test_ledger enable row level security;
alter table public.ai_credit_test_usage enable row level security;
revoke all on public.ai_credit_test_rules,public.ai_credit_test_ledger,public.ai_credit_test_usage from public,anon,authenticated;
grant select on public.ai_credit_test_ledger,public.ai_credit_test_usage to authenticated;
grant select,insert,update on public.ai_credit_test_rules to service_role;
grant select,insert on public.ai_credit_test_ledger to service_role;
grant select,insert,update on public.ai_credit_test_usage to service_role;
create policy "Owner reads own AI credit ledger" on public.ai_credit_test_ledger for select to authenticated using ((select auth.uid())=owner_id);
create policy "Owner reads own AI credit usage" on public.ai_credit_test_usage for select to authenticated using ((select auth.uid())=owner_id);

-- Reservation locks serialize the same wallet. A repeated request is never permission to call AI again.
create function public.reserve_ai_credit_test(p_owner uuid,p_request uuid,p_feature text,p_model text,p_max_microthb bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare rule public.ai_credit_test_rules%rowtype; total numeric; held numeric;
begin
  if p_owner is null or p_request is null or p_feature is null or p_model is null or p_max_microthb is null or p_max_microthb <= 0 then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ai-credit-test:'||p_owner::text,0));
  if exists(select 1 from public.ai_credit_test_usage where owner_id=p_owner and request_id=p_request)
    or exists(select 1 from public.ai_credit_test_ledger where owner_id=p_owner and operation_id=p_request) then return 'duplicate'; end if;
  select * into rule from public.ai_credit_test_rules where feature=p_feature and enabled;
  if not found then return 'rule_disabled'; end if;
  if exists(select 1 from public.ai_credit_test_usage where owner_id=p_owner and status='review') then return 'review_required'; end if;
  select coalesce(sum(amount_microthb),0) into total from public.ai_credit_test_ledger where owner_id=p_owner;
  select coalesce(sum(reserved_microthb),0) into held from public.ai_credit_test_usage where owner_id=p_owner and status='reserved';
  if total-held < p_max_microthb then return 'insufficient'; end if;
  insert into public.ai_credit_test_usage(owner_id,request_id,feature,model,reserved_microthb,multiplier,thb_per_usd)
    values(p_owner,p_request,p_feature,p_model,p_max_microthb,rule.multiplier,rule.thb_per_usd);
  return 'reserved';
end $$;

-- A verified zero-charge failure may be released. Unknown costs retain the hold and stop new AI calls.
-- An actual cost exceeding the authorized reservation requires review, not an automatic over-debit.
create function public.settle_ai_credit_test(p_owner uuid,p_request uuid,p_generation text,p_provider text,p_input bigint,p_output bigint,p_cached bigint,p_cost numeric,p_confirmed_no_charge boolean default false)
returns text language plpgsql security invoker set search_path='' as $$
declare u public.ai_credit_test_usage%rowtype; debit numeric;
begin
  if p_owner is null or p_request is null then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ai-credit-test:'||p_owner::text,0));
  select * into u from public.ai_credit_test_usage where owner_id=p_owner and request_id=p_request for update;
  if not found then return 'not_found'; end if;
  if u.status in ('settled','released') then return u.status; end if;
  if p_confirmed_no_charge and u.status='reserved' and u.generation_id is null and p_generation is null and p_cost=0 then
    update public.ai_credit_test_usage set status='released',actual_cost_usd=0,charged_microthb=0,completed_at=now() where owner_id=p_owner and request_id=p_request;
    return 'released';
  end if;
  if p_cost is null or p_cost < 0 or p_cost > 1000000 or p_generation is null or p_generation='' or p_provider is null or p_provider=''
    or p_input is null or p_input < 0 or p_output is null or p_output < 0 or p_cached is null or p_cached < 0 or p_cached > p_input
    or (u.generation_id is not null and u.generation_id<>p_generation) then
    update public.ai_credit_test_usage set status='review' where owner_id=p_owner and request_id=p_request;
    return 'review';
  end if;
  if exists(select 1 from public.ai_credit_test_usage where generation_id=p_generation and (owner_id,request_id)<>(p_owner,p_request)) then
    update public.ai_credit_test_usage set status='review' where owner_id=p_owner and request_id=p_request;
    return 'review';
  end if;
  debit:=ceil(p_cost*u.thb_per_usd*u.multiplier*1000000);
  if debit > u.reserved_microthb then
    update public.ai_credit_test_usage set status='review',actual_cost_usd=p_cost,generation_id=p_generation,provider=p_provider,input_tokens=p_input,output_tokens=p_output,cached_tokens=p_cached
      where owner_id=p_owner and request_id=p_request;
    return 'review';
  end if;
  if debit > 0 then
    insert into public.ai_credit_test_ledger(owner_id,operation_id,kind,amount_microthb) values(p_owner,p_request,'usage',-debit::bigint);
  end if;
  update public.ai_credit_test_usage set status='settled',actual_cost_usd=p_cost,charged_microthb=debit::bigint,generation_id=p_generation,provider=p_provider,input_tokens=p_input,output_tokens=p_output,cached_tokens=p_cached,completed_at=now()
    where owner_id=p_owner and request_id=p_request;
  return 'settled';
exception when unique_violation then
  update public.ai_credit_test_usage set status='review' where owner_id=p_owner and request_id=p_request and status not in ('settled','released');
  return 'review';
end $$;
revoke all on function public.reserve_ai_credit_test(uuid,uuid,text,text,bigint) from public,anon,authenticated;
revoke all on function public.settle_ai_credit_test(uuid,uuid,text,text,bigint,bigint,bigint,numeric,boolean) from public,anon,authenticated;
grant execute on function public.reserve_ai_credit_test(uuid,uuid,text,text,bigint) to service_role;
grant execute on function public.settle_ai_credit_test(uuid,uuid,text,text,bigint,bigint,bigint,numeric,boolean) to service_role;

create function public.get_ai_credit_test_summary()
returns table(balance_microthb numeric,held_microthb numeric,review_count bigint)
language sql stable security invoker set search_path='' as $$
  select (select coalesce(sum(amount_microthb),0) from public.ai_credit_test_ledger where owner_id=(select auth.uid())),
         (select coalesce(sum(reserved_microthb),0) from public.ai_credit_test_usage where owner_id=(select auth.uid()) and status in ('reserved','review')),
         (select count(*) from public.ai_credit_test_usage where owner_id=(select auth.uid()) and status='review');
$$;
revoke all on function public.get_ai_credit_test_summary() from public,anon;
grant execute on function public.get_ai_credit_test_summary() to authenticated;
