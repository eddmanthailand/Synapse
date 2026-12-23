-- First-owner sender names; no employee account or permission expansion.
begin;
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
commit;
