create table public.synapse_test_catalog_internal_costs (
 owner_id uuid not null references auth.users(id) on delete cascade,
 template_id text not null check(template_id='make-to-order'),
 item_kind text not null check(item_kind in ('product','material','decoration')),
 item_id text not null check(item_id ~ '^[a-zA-Z0-9_-]{1,80}$'),
 unit_cost_satang bigint check(unit_cost_satang between 0 and 9999999999),
 cost_unit text not null default '' check(char_length(cost_unit)<=80),
 notes text not null default '' check(char_length(notes)<=1000),
 revision uuid not null default gen_random_uuid(),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(owner_id,template_id,item_kind,item_id)
);
create table public.synapse_test_catalog_internal_cost_audit (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 template_id text not null, item_kind text not null, item_id text not null,
 before_data jsonb, after_data jsonb not null, created_at timestamptz not null default clock_timestamp()
);
alter table public.synapse_test_catalog_internal_costs enable row level security;
alter table public.synapse_test_catalog_internal_cost_audit enable row level security;
revoke all on public.synapse_test_catalog_internal_costs,public.synapse_test_catalog_internal_cost_audit from public,anon,authenticated,service_role;
grant select,insert,update on public.synapse_test_catalog_internal_costs to service_role;
grant select,insert on public.synapse_test_catalog_internal_cost_audit to service_role;
create function public.owner_save_catalog_internal_cost(p_owner uuid,p_kind text,p_item text,p_cost bigint,p_unit text,p_notes text,p_expected uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 before_row public.synapse_test_catalog_internal_costs%rowtype;
 after_row public.synapse_test_catalog_internal_costs%rowtype;
 catalog_data jsonb;
 group_key text;
begin
 if p_owner is null or p_kind not in ('product','material','decoration') or p_item is null or p_item !~ '^[a-zA-Z0-9_-]{1,80}$' or p_cost is not null and (p_cost<0 or p_cost>9999999999 or btrim(coalesce(p_unit,''))='') or p_unit is null or char_length(p_unit)>80 or p_notes is null or char_length(p_notes)>1000 then raise exception 'invalid cost'; end if;
 group_key=case p_kind when 'product' then 'products' when 'material' then 'materials' else 'decorations' end;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_kind||':'||p_item,0));
 select data into catalog_data from public.business_catalog_template_sandbox where owner_id=p_owner and template_id='make-to-order';
 if not exists (select 1 from pg_catalog.jsonb_array_elements(coalesce(catalog_data->group_key,'[]'::jsonb)) e where e->>'id'=p_item) then raise exception 'catalog item not found';end if;
 select * into before_row from public.synapse_test_catalog_internal_costs where owner_id=p_owner and template_id='make-to-order' and item_kind=p_kind and item_id=p_item for update;
 if before_row.revision is distinct from p_expected then return jsonb_build_object('outcome','conflict');end if;
 if before_row.revision is not null and before_row.unit_cost_satang is not distinct from p_cost and before_row.cost_unit=p_unit and before_row.notes=p_notes then return jsonb_build_object('outcome','already_current','row',to_jsonb(before_row));end if;
 insert into public.synapse_test_catalog_internal_costs(owner_id,template_id,item_kind,item_id,unit_cost_satang,cost_unit,notes)
 values(p_owner,'make-to-order',p_kind,p_item,p_cost,p_unit,p_notes)
 on conflict(owner_id,template_id,item_kind,item_id) do update set unit_cost_satang=excluded.unit_cost_satang,cost_unit=excluded.cost_unit,notes=excluded.notes,revision=gen_random_uuid(),updated_at=clock_timestamp()
 returning * into after_row;
 insert into public.synapse_test_catalog_internal_cost_audit(owner_id,template_id,item_kind,item_id,before_data,after_data)
 values(p_owner,'make-to-order',p_kind,p_item,case when before_row.revision is null then null else to_jsonb(before_row) end,to_jsonb(after_row));
 return jsonb_build_object('outcome','saved','row',to_jsonb(after_row));
end $$;
revoke all on function public.owner_save_catalog_internal_cost(uuid,text,text,bigint,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.owner_save_catalog_internal_cost(uuid,text,text,bigint,text,text,uuid) to service_role;
comment on table public.synapse_test_catalog_internal_costs is 'Private owner-only standard unit costs. Never included in catalog/customer or AI Admin projections.';