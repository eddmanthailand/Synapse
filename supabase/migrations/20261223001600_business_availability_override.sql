-- Separate short-lived availability from the normal profile and weekly schedule.
create table public.business_availability_override (
 owner_id uuid not null references auth.users(id) on delete cascade,
 template_id text not null check(template_id in ('make-to-order','projects','classes','services','accommodation','rentals')),
 mode text not null check(mode in ('closed','open')),
 until_at timestamptz not null,
 updated_at timestamptz not null default now(),
 primary key(owner_id,template_id),
 check(until_at>updated_at and until_at<=updated_at+interval '24 hours')
);
alter table public.business_availability_override enable row level security;
revoke all on public.business_availability_override from public,anon,authenticated;
grant select,insert,update,delete on public.business_availability_override to authenticated;
grant select on public.business_availability_override to service_role;
create policy "Owner manages own temporary availability" on public.business_availability_override for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
