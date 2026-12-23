-- Only an explicitly closed shop may remain overridden until the Owner reopens.
-- Existing timed rows and normal weekly hours are unchanged.
alter table public.business_availability_override alter column until_at drop not null;
alter table public.business_availability_override add constraint indefinite_only_closed check (until_at is not null or mode='closed');
