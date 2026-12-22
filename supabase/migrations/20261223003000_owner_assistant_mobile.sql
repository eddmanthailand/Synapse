-- Private first-owner assistant chat; no messages or subscriptions granted automatically.
create table public.owner_assistant_messages (
 owner_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 role text not null check(role in ('user','assistant','notice')),
 body text not null check(length(body) between 1 and 6000),
 file_names text[] not null default '{}',
 target_path text check(target_path in ('/admin/customer-chat-preview','/admin/business-form-preview','/admin/business-catalog-preview','/admin/owner-assistant-mobile')),
 created_at timestamptz not null default now(),
 primary key(owner_id,request_id,role)
);
create index owner_assistant_messages_history on public.owner_assistant_messages(owner_id,created_at desc);
alter table public.owner_assistant_messages enable row level security;
revoke all on public.owner_assistant_messages from public,anon,authenticated;
grant select on public.owner_assistant_messages to authenticated;
grant select,insert on public.owner_assistant_messages to service_role;
create policy "Owner reads own assistant history" on public.owner_assistant_messages for select to authenticated using ((select auth.uid())=owner_id);
create table public.owner_assistant_push_devices (
 owner_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null check(length(endpoint) between 10 and 2000),
 p256dh text not null check(length(p256dh) between 20 and 150),
 auth_key text not null check(length(auth_key) between 10 and 100),
 expiration_time bigint,
 updated_at timestamptz not null default now(),
 primary key(owner_id,endpoint)
);
alter table public.owner_assistant_push_devices enable row level security;
revoke all on public.owner_assistant_push_devices from public,anon,authenticated;
grant select,insert,update,delete on public.owner_assistant_push_devices to authenticated;
grant select,delete on public.owner_assistant_push_devices to service_role;
create policy "Owner manages own push devices" on public.owner_assistant_push_devices for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
