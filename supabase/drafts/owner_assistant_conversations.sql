-- Additive first-owner pilot; apply after owner_assistant_mobile and combined pilot migration.
begin;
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
commit;
