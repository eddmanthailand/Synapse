-- DRAFT: first-owner published catalog Web Chat, separately reviewed before migration.
begin;
create table if not exists public.web_chat_customers (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 line_user_id text not null, display_name text not null, waiting boolean not null default false,
 created_at timestamptz not null default now(), unique(owner_id,line_user_id), unique(owner_id,id)
);
create table if not exists public.web_chat_sessions (
 token_hash text primary key, owner_id uuid not null, customer_id uuid not null,
 expires_at timestamptz not null,
 foreign key(owner_id,customer_id) references public.web_chat_customers(owner_id,id) on delete cascade
);
create table if not exists public.web_chat_messages (
 id uuid primary key, owner_id uuid not null, customer_id uuid not null,
 author text not null check(author in ('customer','ai','owner','system')),
 body text not null check(char_length(body) between 1 and 8000),
 created_at timestamptz not null default now(),
 foreign key(owner_id,customer_id) references public.web_chat_customers(owner_id,id) on delete cascade
);
create index if not exists web_chat_history on public.web_chat_messages(owner_id,customer_id,created_at desc);
create index if not exists web_chat_rate on public.web_chat_messages(owner_id,created_at desc) where author='customer';
alter table public.web_chat_customers enable row level security;
alter table public.web_chat_sessions enable row level security;
alter table public.web_chat_messages enable row level security;
revoke all on public.web_chat_customers,public.web_chat_sessions,public.web_chat_messages from anon,authenticated;
grant select,insert,update,delete on public.web_chat_customers,public.web_chat_sessions,public.web_chat_messages to service_role;
-- Serialize owner-wide checks, including simultaneous customers. Idempotent message IDs.
create or replace function public.web_chat_accept(p_owner uuid,p_customer uuid,p_id uuid,p_body text)
returns text language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('web-chat:'||p_owner::text,0));
 if exists(select 1 from public.web_chat_messages where id=p_id) then return 'duplicate'; end if;
 if (select count(*) from public.web_chat_messages where owner_id=p_owner and author='customer' and created_at>now()-interval '24 hours') >= 150 then return 'limited'; end if;
 if (select count(*) from public.web_chat_messages where owner_id=p_owner and customer_id=p_customer and author='customer' and created_at>now()-interval '1 minute') >= 3 then return 'limited'; end if;
 insert into public.web_chat_messages(id,owner_id,customer_id,author,body) values(p_id,p_owner,p_customer,'customer',p_body);
 return 'accepted';
end;
$$;
revoke all on function public.web_chat_accept(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.web_chat_accept(uuid,uuid,uuid,text) to service_role;
commit;
