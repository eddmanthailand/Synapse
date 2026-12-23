-- DRAFT, apply only AFTER web_chat.sql and owner_customer_registry.sql.
-- Called server-side only after LINE has verified the customer identity.
begin;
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
commit;
