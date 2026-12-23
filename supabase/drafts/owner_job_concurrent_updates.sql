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
