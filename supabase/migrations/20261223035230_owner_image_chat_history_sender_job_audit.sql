-- Preserve all existing chat rows and access policies.
alter table public.platform_ai_model_settings
  drop constraint platform_ai_model_settings_profile_check,
  add constraint platform_ai_model_settings_profile_check
  check(profile in ('owner_ai_admin','super_admin_ai_admin','owner_image_generation','super_admin_image_generation'));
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
-- Apply after web_chat.sql and owner_storage quota function includes this bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('business-sandbox-web-chat-files','business-sandbox-web-chat-files',false,4000000,array['application/pdf','image/png','image/jpeg'])
on conflict(id) do nothing;
create table public.web_chat_attachments(
 id uuid primary key, owner_id uuid not null, customer_id uuid not null,
 message_id uuid not null references public.web_chat_messages(id) on delete cascade,
 name text not null check(length(name) between 1 and 180),
 mime text not null check(mime in ('application/pdf','image/png','image/jpeg')),
 size integer not null check(size between 1 and 4000000),
 foreign key(owner_id,customer_id) references public.web_chat_customers(owner_id,id) on delete cascade
);
create index web_chat_attachments_history on public.web_chat_attachments(owner_id,customer_id,message_id);
alter table public.web_chat_attachments enable row level security;
revoke all on public.web_chat_attachments from public,anon,authenticated;
grant select,insert,update,delete on public.web_chat_attachments to service_role;
create or replace function public.web_chat_accept_files(p_owner uuid,p_customer uuid,p_id uuid,p_body text,p_files jsonb)
returns text language plpgsql security invoker set search_path='' as $$
declare accepted text; f jsonb;
begin
 if jsonb_typeof(p_files)<>'array' or jsonb_array_length(p_files) not between 1 and 3 then return 'invalid'; end if;
 accepted:=public.web_chat_accept(p_owner,p_customer,p_id,p_body);
 if accepted<>'accepted' then return accepted; end if;
 for f in select value from jsonb_array_elements(p_files) loop
  insert into public.web_chat_attachments(id,owner_id,customer_id,message_id,name,mime,size)
    values((f->>'id')::uuid,p_owner,p_customer,p_id,f->>'name',f->>'mime',(f->>'size')::integer);
 end loop;
 return 'accepted';
end; $$;
revoke all on function public.web_chat_accept_files(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.web_chat_accept_files(uuid,uuid,uuid,text,jsonb) to service_role;
-- First-owner sender names; no employee account or permission expansion.
alter table public.web_chat_messages
 add column sender_actor_id uuid,
 add column sender_display_name text check (sender_display_name is null or char_length(sender_display_name) between 1 and 60);
create table public.web_chat_sender_settings(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(btrim(display_name)) between 1 and 60),
 updated_at timestamptz not null default now()
);
alter table public.web_chat_sender_settings enable row level security;
revoke all on public.web_chat_sender_settings from public,anon,authenticated;
grant select,insert,update,delete on public.web_chat_sender_settings to service_role;
-- Populate sender snapshots for all NEW messages. Old messages deliberately retain null
-- actor/name instead of inventing historical attribution. Owner ID is verified server-side.
create function public.web_chat_snapshot_sender() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.author='owner' then
  if new.sender_actor_id is distinct from new.owner_id then raise exception 'owner actor required'; end if;
  select display_name into new.sender_display_name from public.web_chat_sender_settings where owner_id=new.owner_id;
  new.sender_display_name:=coalesce(new.sender_display_name,'เจ้าของร้าน');
 elsif new.author='ai' then
  new.sender_actor_id:=null; new.sender_display_name:='AI Admin';
 elsif new.author='system' then
  new.sender_actor_id:=null; new.sender_display_name:='ระบบ';
 else
  new.sender_actor_id:=null;new.sender_display_name:=null;
 end if;
 return new;
end;$$;
revoke all on function public.web_chat_snapshot_sender() from public,anon,authenticated;
grant execute on function public.web_chat_snapshot_sender() to service_role;
create trigger web_chat_sender_snapshot before insert on public.web_chat_messages for each row execute function public.web_chat_snapshot_sender();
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
-- Additive first-owner pilot; apply after owner_assistant_mobile and combined pilot migration.
create table public.owner_assistant_conversations (
 owner_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 conversation_id uuid not null default gen_random_uuid(),
 created_at timestamptz not null default now(),
 owner_digest jsonb not null default '[]'::jsonb check(jsonb_typeof(owner_digest)='array' and jsonb_array_length(owner_digest)<=32),
 primary key(owner_id,actor_id),
 unique(owner_id,actor_id,conversation_id),
 check(owner_id=actor_id) -- No employee accounts in this pilot.
);
alter table public.owner_assistant_conversations enable row level security;
revoke all on public.owner_assistant_conversations from public,anon,authenticated;
grant select on public.owner_assistant_conversations to authenticated;
grant select,insert,update on public.owner_assistant_conversations to service_role;
create policy "Owner reads own active conversation" on public.owner_assistant_conversations for select to authenticated using((select auth.uid())=owner_id and (select auth.uid())=actor_id);
insert into public.owner_assistant_conversations(owner_id,actor_id,conversation_id)
 select distinct owner_id,owner_id,owner_id from public.owner_assistant_messages;
alter table public.owner_assistant_messages add column actor_id uuid references auth.users(id) on delete cascade, add column conversation_id uuid;
update public.owner_assistant_messages set actor_id=owner_id,conversation_id=owner_id;
alter table public.owner_assistant_messages alter column actor_id set not null, alter column conversation_id set not null,
 add constraint owner_assistant_pilot_actor check(actor_id=owner_id);
drop policy "Owner reads own assistant history" on public.owner_assistant_messages;
create policy "Owner reads own actor history" on public.owner_assistant_messages for select to authenticated using((select auth.uid())=owner_id and (select auth.uid())=actor_id);
create index owner_assistant_actor_history on public.owner_assistant_messages(owner_id,actor_id,conversation_id,created_at desc,request_id desc,role desc);
-- For durable notices emitted by other existing server routes, attach to current conversation.
create function public.owner_assistant_message_scope() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.actor_id is null then new.actor_id:=new.owner_id;end if;
 if new.conversation_id is null then
  insert into public.owner_assistant_conversations(owner_id,actor_id) values(new.owner_id,new.actor_id) on conflict do nothing;
  select conversation_id into new.conversation_id from public.owner_assistant_conversations where owner_id=new.owner_id and actor_id=new.actor_id;
 end if;
 return new;
end $$;
revoke all on function public.owner_assistant_message_scope() from public,anon,authenticated;
grant execute on function public.owner_assistant_message_scope() to service_role;
create trigger owner_assistant_scope before insert on public.owner_assistant_messages for each row execute function public.owner_assistant_message_scope();
-- Keep the latest 32 compact, verbatim owner decision/request excerpts.
-- They are evidence of what was said, never proof of a successful action.
update public.owner_assistant_conversations c set owner_digest=coalesce((
 select jsonb_agg(jsonb_build_object('request_id',q.request_id,'at',q.created_at,'quote',left(q.body,250)) order by q.created_at desc)
 from (select m.request_id,m.created_at,m.body from public.owner_assistant_messages m
 where m.owner_id=c.owner_id and m.actor_id=c.actor_id and m.conversation_id=c.conversation_id and m.role='user'
 and m.body ~* '(ต้อง|ให้|ไม่|ตกลง|ขอ|ค้าง|กรุณา|อย่า|กำหนด|ไว้|confirm|must|need)'
 order by m.created_at desc limit 32) q
),'[]'::jsonb);
create function public.owner_assistant_digest_insert() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.role='user' and new.body ~* '(ต้อง|ให้|ไม่|ตกลง|ขอ|ค้าง|กรุณา|อย่า|กำหนด|ไว้|confirm|must|need)' then
  update public.owner_assistant_conversations c set owner_digest=(
   select jsonb_agg(entry order by ord) from jsonb_array_elements(jsonb_build_array(jsonb_build_object('request_id',new.request_id,'at',new.created_at,'quote',left(new.body,250)))||c.owner_digest)
    with ordinality as e(entry,ord) where ord<=32
  ) where c.owner_id=new.owner_id and c.actor_id=new.actor_id and c.conversation_id=new.conversation_id;
 end if;
 return new;
end $$;
revoke all on function public.owner_assistant_digest_insert() from public,anon,authenticated;
grant execute on function public.owner_assistant_digest_insert() to service_role;
create trigger owner_assistant_digest after insert on public.owner_assistant_messages for each row execute function public.owner_assistant_digest_insert();
-- New wrapper; does not replace/rewrite an applied migration. Existing RPC remains
-- service-role-only and is called under the same row lock inside this transaction.
create or replace function public.owner_job_mutate_checked(p_owner uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 j public.synapse_test_jobs%rowtype;
 old_status text; current_step jsonb; audit jsonb; at_time timestamptz; old_job jsonb; old_step jsonb; old_payment jsonb; new_payment jsonb; before_details jsonb; after_details jsonb;
begin
 if p_action='create_request' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('owner-job-request:'||p_owner::text||':'||(p_payload->>'request_id'),0));
  select * into j from public.synapse_test_jobs where owner_user_id=p_owner and request_id=(p_payload->>'request_id')::uuid for update;
  if found then
   if j.customer_id=(p_payload->>'customer_id')::uuid and j.narrative=p_payload->>'narrative'
     and j.quantity=(p_payload->>'quantity')::integer and j.unit=p_payload->>'unit'
     and j.total_satang is not distinct from (p_payload->>'total_satang')::bigint
     and j.due_date is not distinct from (p_payload->>'due_date')::date
     and j.conversation_ref is not distinct from p_payload->>'conversation_ref' then
    return jsonb_build_object('outcome','already_current','job',to_jsonb(j),'reason','request_exists','state_at',j.created_at);
   end if;
   return jsonb_build_object('outcome','conflict','job',to_jsonb(j),'reason','request_reused');
  end if;
  select * into j from public.owner_job_mutate(p_owner,p_action,p_payload);
  return jsonb_build_object('outcome','updated','job',to_jsonb(j));
 end if;
 select * into strict j from public.synapse_test_jobs where owner_user_id=p_owner and id=(p_payload->>'id')::uuid for update;
 old_status:=j.status; old_job:=to_jsonb(j);
 -- Compare the requested semantic state under lock, before CAS. An exact retry
 -- (even with stale expected_updated_at) must not append an event or touch time.
 if p_action='set_step_done' then
  select s into current_step from jsonb_array_elements(j.steps) s where s->>'id'=p_payload->>'step_id';
  if current_step is null or (p_payload ? 'assignee' and lower(btrim(current_step->>'assignee'))<>lower(btrim(p_payload->>'assignee'))) then
   return jsonb_build_object('outcome','conflict','job',to_jsonb(j),'current_step',current_step,'reason','step_changed');
  end if;
  old_step:=current_step;
  if current_step->'done'=p_payload->'done' then
   return jsonb_build_object('outcome','already_current','job',to_jsonb(j),'current_step',current_step,'state_at',current_step->'state_changed_at','actor_id',current_step->'state_actor_id');
  end if;
 elsif p_action='set_status' or p_action in ('mark_quoted','confirm_order') then
  if (p_action='set_status' and j.status=p_payload->>'status') or
     (p_action='mark_quoted' and j.status='quoted') or
     (p_action='confirm_order' and j.status='confirmed' and j.job_number is not null) then
   select e into audit from jsonb_array_elements(j.events) with ordinality q(e,n)
   where e->>'kind'='job_status' and e->>'to_status'=j.status order by n desc limit 1;
   return jsonb_build_object('outcome','already_current','job',to_jsonb(j),'state_at',audit->'at','actor_id',audit->'actor_id');
  end if;
 end if;
 if p_action='verify_payment' then
  select p into old_payment from jsonb_array_elements(j.payments) p where p->>'id'=p_payload->>'payment_id';
 end if;
 if j.updated_at is distinct from (p_payload->>'expected_updated_at')::timestamptz then
  if current_step is not null then
   return jsonb_build_object('outcome','conflict','job',to_jsonb(j),'current_step',current_step,'state_at',current_step->'state_changed_at','actor_id',current_step->'state_actor_id','reason','stale');
  end if;
  select e into audit from jsonb_array_elements(j.events) with ordinality q(e,n) where e->>'kind'='job_status' and e->>'to_status'=j.status order by n desc limit 1;
  return jsonb_build_object('outcome','conflict','job',to_jsonb(j),'state_at',audit->'at','actor_id',audit->'actor_id','reason','stale');
 end if;
 select * into j from public.owner_job_mutate(p_owner,p_action,p_payload);
 -- Only the authenticated pilot Owner is the actor. Assignee is the work tag,
 -- not a claim that an employee signed in or performed the change.
 at_time:=clock_timestamp();
 if p_action='set_step_done' then
  select jsonb_agg(case when s->>'id'=p_payload->>'step_id' then s||jsonb_build_object('state_changed_at',at_time,'state_actor_id',p_owner) else s end order by ord)
  into j.steps from jsonb_array_elements(j.steps) with ordinality q(s,ord);
  select s into current_step from jsonb_array_elements(j.steps) s where s->>'id'=p_payload->>'step_id';
  audit:=jsonb_build_object('kind','step_state','id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','step_id',current_step->>'id','assignee',current_step->>'assignee','done',current_step->'done','from_done',old_step->'done','to_done',current_step->'done','message',concat(current_step->>'assignee',' · ',current_step->>'step',case when (current_step->>'done')::boolean then ' · เสร็จแล้ว' else ' · ยังไม่เสร็จ' end),'visibility','internal','evidence','[]'::jsonb);
 elsif p_action='edit_details' then
  select jsonb_object_agg(k,old_job->k),jsonb_object_agg(k,to_jsonb(j)->k) into before_details,after_details
  from unnest(array['customer_id','narrative','quantity','unit','total_satang','due_date','conversation_ref','status']) k;
  if before_details is distinct from after_details then
   audit:=jsonb_build_object('kind','job_details','id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','before',before_details,'after',after_details,'message','แก้ไขรายละเอียดคำขอราคา','visibility','internal','evidence','[]'::jsonb);
  end if;
 elsif p_action='add_step' then
  current_step:=j.steps->(jsonb_array_length(j.steps)-1);
  audit:=jsonb_build_object('kind','step_added','id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','step_id',current_step->>'id','assignee',current_step->>'assignee','step',current_step->>'step','to_done',current_step->'done','message',concat('เพิ่มขั้นตอน: ',current_step->>'assignee',' · ',current_step->>'step'),'visibility','internal','evidence','[]'::jsonb);
 elsif p_action='add_payment' or p_action='verify_payment' then
  if p_action='add_payment' then new_payment:=j.payments->(jsonb_array_length(j.payments)-1);
  else select q into new_payment from jsonb_array_elements(j.payments) q where q->>'id'=p_payload->>'payment_id';end if;
  -- Evidence remains in the payment record; audit does not copy links or files.
  audit:=jsonb_build_object('kind',case when p_action='add_payment' then 'payment_added' else 'payment_verified' end,'id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','payment_id',new_payment->>'id','before',old_payment-'evidence','after',new_payment-'evidence','message',case when p_action='add_payment' then 'บันทึกรายการชำระเงิน' else 'ยืนยันรายการชำระเงิน' end,'visibility','internal','evidence','[]'::jsonb);
 elsif p_action='add_event' then
  -- Preserve exactly one progress event, enriching it with the actual actor.
  j.events:=jsonb_set(j.events,array[(jsonb_array_length(j.events)-1)::text],(j.events->(jsonb_array_length(j.events)-1))||jsonb_build_object('actor_id',p_owner,'actor_role','owner','at',at_time));
  update public.synapse_test_jobs set events=j.events,updated_at=at_time where owner_user_id=p_owner and id=j.id returning * into j;
 elsif old_status is distinct from j.status then
  audit:=jsonb_build_object('kind','job_status','id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','from_status',old_status,'to_status',j.status,'message',concat('อัปเดตสถานะงาน: ',old_status,' → ',j.status),'visibility','internal','evidence','[]'::jsonb);
 end if;
 if audit is not null then
  update public.synapse_test_jobs set steps=j.steps,events=j.events||jsonb_build_array(audit),updated_at=at_time
  where owner_user_id=p_owner and id=j.id returning * into j;
 end if;
 return jsonb_build_object('outcome','updated','job',to_jsonb(j),'current_step',current_step,'state_at',case when audit is not null then to_jsonb(at_time) else null end);
end $$;
revoke all on function public.owner_job_mutate_checked(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.owner_job_mutate_checked(uuid,text,jsonb) to service_role;
