-- Publication is explicitly enabled for the fictional first-owner test catalog.
create table public.line_test_catalog_publication (
 owner_id uuid primary key references auth.users(id), slug text not null unique check(slug='tungdee-studio'),
 enabled boolean not null default false, updated_at timestamptz not null default now()
);
-- Legacy LINE-compatible JPEG derivatives only; future uploads live in private Storage.
create table public.line_test_catalog_thumbnail (
 owner_id uuid not null references auth.users(id), asset_id uuid not null,
 jpeg_base64 text not null check(length(jpeg_base64) between 4 and 350000),
 created_at timestamptz not null default now(), primary key(owner_id,asset_id)
);
alter table public.line_test_catalog_publication enable row level security;
alter table public.line_test_catalog_thumbnail enable row level security;
revoke all on public.line_test_catalog_publication,public.line_test_catalog_thumbnail from public,anon,authenticated;
grant select,insert,update on public.line_test_catalog_publication to service_role;
grant select on public.line_test_catalog_thumbnail to service_role;
alter table public.line_test_outbox add column message_payload jsonb check(message_payload is null or (jsonb_typeof(message_payload)='array' and jsonb_array_length(message_payload)<=5));
