create or replace function public.owner_create_direct_job(p_owner uuid,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.synapse_test_jobs%rowtype; customer public.synapse_test_customers%rowtype; n bigint; at_time timestamptz:=clock_timestamp();
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('owner-job-request:'||p_owner::text||':'||(p_payload->>'request_id'),0));
 select * into j from public.synapse_test_jobs where owner_user_id=p_owner and request_id=(p_payload->>'request_id')::uuid for update;
 if found then
   if j.job_number is not null and j.customer_id=(p_payload->>'customer_id')::uuid and j.narrative=p_payload->>'narrative' and j.quantity=(p_payload->>'quantity')::integer and j.unit=p_payload->>'unit' and j.total_satang is not distinct from (p_payload->>'total_satang')::bigint and j.due_date is not distinct from (p_payload->>'due_date')::date and j.conversation_ref is not distinct from p_payload->>'conversation_ref' then
     return jsonb_build_object('outcome','already_current','job',to_jsonb(j),'reason','request_exists','state_at',j.created_at);
   end if;
   return jsonb_build_object('outcome','conflict','job',to_jsonb(j),'reason','request_reused');
 end if;
 select * into strict customer from public.synapse_test_customers where id=(p_payload->>'customer_id')::uuid and owner_id=p_owner;
 if nullif(p_payload->>'conversation_ref','') is not null and not exists(select 1 from public.synapse_test_customer_identities where owner_id=p_owner and customer_id=customer.id and channel||':'||identity_key=p_payload->>'conversation_ref') then raise exception 'Chat identity not linked to customer';end if;
 if (p_payload->>'quantity')::integer<=0 or length(btrim(p_payload->>'unit'))=0 or length(btrim(p_payload->>'narrative'))=0 then raise exception 'Invalid job data';end if;
 insert into public.synapse_test_job_sequences(owner_user_id,next_number) values(p_owner,2)
 on conflict(owner_user_id) do update set next_number=public.synapse_test_job_sequences.next_number+1 returning next_number-1 into n;
 insert into public.synapse_test_jobs(owner_user_id,customer_id,customer_name,conversation_ref,job_number,narrative,quantity,unit,total_satang,due_date,request_id,status,events,created_at,updated_at)
 values(p_owner,customer.id,customer.display_name,p_payload->>'conversation_ref','JOB-'||lpad(n::text,greatest(6,length(n::text)),'0'),p_payload->>'narrative',(p_payload->>'quantity')::integer,p_payload->>'unit',(p_payload->>'total_satang')::bigint,(p_payload->>'due_date')::date,(p_payload->>'request_id')::uuid,'confirmed',jsonb_build_array(jsonb_build_object('kind','job_created_direct','id',gen_random_uuid(),'at',at_time,'actor_id',p_owner,'actor_role','owner','message','สร้างงานโดยตรงจากรายการผลิตที่ตรวจแล้ว','visibility','internal','evidence','[]'::jsonb)),at_time,at_time) returning * into j;
 return jsonb_build_object('outcome','updated','job',to_jsonb(j));
end $$;
revoke all on function public.owner_create_direct_job(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.owner_create_direct_job(uuid,jsonb) to service_role;
