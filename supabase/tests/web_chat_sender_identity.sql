-- Disposable test database ONLY, after reviewed sender draft. No live data.
begin;
do $$
declare own uuid:=gen_random_uuid(); cust uuid:=gen_random_uuid(); one uuid:=gen_random_uuid(); two uuid:=gen_random_uuid(); ai uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(own);
 insert into public.web_chat_customers(id,owner_id,line_user_id,display_name) values(cust,own,'U'||replace(gen_random_uuid()::text,'-',''),'Synthetic customer');
 insert into public.web_chat_sender_settings(owner_id,display_name) values(own,'Tester One');
 insert into public.web_chat_messages(id,owner_id,customer_id,author,body,sender_actor_id,sender_display_name) values(one,own,cust,'owner','message',own,'fake client name');
 update public.web_chat_sender_settings set display_name='Tester Two' where owner_id=own;
 insert into public.web_chat_messages(id,owner_id,customer_id,author,body,sender_actor_id) values(two,own,cust,'owner','next',own);
 insert into public.web_chat_messages(id,owner_id,customer_id,author,body,sender_actor_id,sender_display_name) values(ai,own,cust,'ai','reply',own,'fake owner');
 if not exists(select 1 from public.web_chat_messages where id=one and sender_actor_id=own and sender_display_name='Tester One') then raise exception 'snapshot wrong'; end if;
 if not exists(select 1 from public.web_chat_messages where id=two and sender_actor_id=own and sender_display_name='Tester Two') then raise exception 'new snapshot wrong'; end if;
 if not exists(select 1 from public.web_chat_messages where id=ai and sender_actor_id is null and sender_display_name='AI Admin') then raise exception 'AI impersonation'; end if;
 begin
  insert into public.web_chat_messages(id,owner_id,customer_id,author,body,sender_actor_id) values(gen_random_uuid(),own,cust,'owner','forged',gen_random_uuid());
  raise exception 'forged accepted';
 exception when others then
  if sqlerrm<>'owner actor required' then raise; end if;
 end;
end; $$;
rollback;
