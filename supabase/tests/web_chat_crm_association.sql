-- Disposable local database ONLY, after the three reviewed drafts are applied.
-- Uses synthetic records and rolls back; do not run against production.
begin;
do $$
declare
 owner uuid:=gen_random_uuid(); other_owner uuid:=gen_random_uuid();
 mapped uuid:=gen_random_uuid(); offline uuid:=gen_random_uuid();
 web_conflict uuid:=gen_random_uuid();
 conflict_line text:='U'||replace(gen_random_uuid()::text,'-','');
 web_known uuid:=gen_random_uuid(); web_new uuid:=gen_random_uuid(); web_pending uuid:=gen_random_uuid();
 new_line text:='U'||replace(gen_random_uuid()::text,'-','');
 known_line text:='U'||replace(gen_random_uuid()::text,'-','');
 pending_line text:='U'||replace(gen_random_uuid()::text,'-','');
 count_before integer;
begin
 insert into auth.users(id) values(owner),(other_owner);
 insert into public.synapse_test_customers(id,owner_id,display_name) values
   (mapped,owner,'Verified existing'),(offline,owner,'Possible offline match');
 insert into public.synapse_test_customer_identities(owner_id,customer_id,channel,identity_key)
   values(owner,mapped,'line',known_line);
 insert into public.web_chat_customers(id,owner_id,line_user_id,display_name) values
   (web_known,owner,known_line,'Different display name'),
   (web_new,owner,new_line,'New verified customer'),
   (web_pending,owner,pending_line,'Possible offline match'),(web_conflict,owner,conflict_line,'Conflicting record');
 insert into public.synapse_test_customer_identities(owner_id,customer_id,channel,identity_key) values
 (owner,mapped,'line',conflict_line),(owner,offline,'web',web_conflict::text);
 if public.crm_associate_verified_web(owner,web_known)<>'linked' then raise exception 'known identity failed'; end if;
 if not exists(select 1 from public.synapse_test_customer_identities where owner_id=owner and customer_id=mapped and channel='web' and identity_key=web_known::text) then raise exception 'existing identity not reused'; end if;
 if public.crm_associate_verified_web(owner,web_new)<>'linked' then raise exception 'new identity failed'; end if;
 select count(*) into count_before from public.synapse_test_customers where owner_id=owner;
 if public.crm_associate_verified_web(owner,web_new)<>'linked' then raise exception 'repeat failed'; end if;
 if count_before<>(select count(*) from public.synapse_test_customers where owner_id=owner) then raise exception 'duplicate CRM record'; end if;
 if public.crm_associate_verified_web(owner,web_pending)<>'pending_match' then raise exception 'possible duplicate incorrectly linked'; end if;
 if exists(select 1 from public.synapse_test_customer_identities where owner_id=owner and identity_key in (web_pending::text,pending_line)) then raise exception 'unexpected auto-merge by name'; end if;
 if public.crm_associate_verified_web(owner,web_conflict)<>'pending_conflict' then raise exception 'conflict silently merged'; end if;
 if not exists(select 1 from public.synapse_test_customer_identities where owner_id=owner and customer_id=offline and channel='web' and identity_key=web_conflict::text) then raise exception 'conflicting link rewritten'; end if;
 if public.crm_associate_verified_web(other_owner,web_new)<>'unverified' then raise exception 'cross-owner identity accepted'; end if;
end; $$;
rollback;
