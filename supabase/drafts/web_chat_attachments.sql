-- Apply after web_chat.sql and owner_storage quota function includes this bucket.
begin;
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
commit;
