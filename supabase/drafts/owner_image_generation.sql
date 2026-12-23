-- First-owner image work. Apply after model-profile migration and quota accounting for this bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('business-sandbox-owner-images','business-sandbox-owner-images',false,8000000,array['image/png','image/jpeg','image/webp'])
on conflict(id) do nothing;
create table public.owner_image_work(
 owner_id uuid not null references auth.users(id),request_id uuid not null,
 prompt text not null check(length(prompt) between 1 and 4000),model text not null,
 prior_id uuid, reference_types text[] not null default '{}',result_ready boolean not null default false,
 edit_state jsonb, created_at timestamptz not null default now(), primary key(owner_id,request_id),
 foreign key(owner_id,prior_id) references public.owner_image_work(owner_id,request_id)
);
alter table public.owner_image_work enable row level security;
revoke all on public.owner_image_work from public,anon,authenticated;
grant select,insert,update,delete on public.owner_image_work to service_role;
-- Image rules use the existing exchange rate but never the chat markup.
insert into public.ai_credit_test_rules(feature,multiplier,thb_per_usd,enabled)
select 'image',1,thb_per_usd,enabled from public.ai_credit_test_rules where feature='owner_assistant'
on conflict(feature) do nothing;
create function public.reserve_owner_image_credit(p_owner uuid,p_request uuid,p_model text,p_markup numeric,p_max_microthb bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare rule public.ai_credit_test_rules%rowtype; setting public.platform_ai_model_settings%rowtype; total numeric; held numeric;
begin
 if p_max_microthb<=0 or p_max_microthb>100000000 then return 'invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ai-credit-test:'||p_owner::text,0));
 if exists(select 1 from public.ai_credit_test_usage where owner_id=p_owner and request_id=p_request) or exists(select 1 from public.ai_credit_test_ledger where owner_id=p_owner and operation_id=p_request) then return 'duplicate';end if;
 select * into rule from public.ai_credit_test_rules where feature='image' and enabled;
 if not found then return 'rule_disabled';end if;
 select * into setting from public.platform_ai_model_settings where profile='owner_image_generation' for share;
 if not found or setting.model_id is distinct from p_model or setting.markup_multiplier is distinct from p_markup or p_markup is null or p_markup<1 then return 'settings_changed';end if;
 if exists(select 1 from public.ai_credit_test_usage where owner_id=p_owner and (status='review' or (feature='image' and status='reserved'))) then return 'review_required';end if;
 select coalesce(sum(amount_microthb),0) into total from public.ai_credit_test_ledger where owner_id=p_owner;
 select coalesce(sum(reserved_microthb),0) into held from public.ai_credit_test_usage where owner_id=p_owner and status='reserved';
 if total-held<p_max_microthb then return 'insufficient';end if;
 insert into public.ai_credit_test_usage(owner_id,request_id,feature,model,reserved_microthb,multiplier,thb_per_usd) values(p_owner,p_request,'image',p_model,p_max_microthb,p_markup,rule.thb_per_usd);
 return 'reserved';
end $$;
revoke all on function public.reserve_owner_image_credit(uuid,uuid,text,numeric,bigint) from public,anon,authenticated;
grant execute on function public.reserve_owner_image_credit(uuid,uuid,text,numeric,bigint) to service_role;
