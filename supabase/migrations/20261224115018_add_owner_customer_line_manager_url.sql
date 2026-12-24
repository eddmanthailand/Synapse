-- Applied to test database on 2026-12-24 with Owner approval. Manager room IDs are not Messaging API IDs.
alter table public.synapse_test_customers add column if not exists line_manager_url text;
alter table public.synapse_test_customers add constraint synapse_test_customer_manager_url_check check (line_manager_url is null or line_manager_url ~ '^https://chat[.]line[.]biz/U[0-9A-Fa-f]{32}/chat/U[0-9A-Fa-f]{32}$');
create unique index if not exists synapse_test_customer_manager_url_unique on public.synapse_test_customers(owner_id,line_manager_url) where line_manager_url is not null;
