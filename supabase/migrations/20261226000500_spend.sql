-- create_purchase_order dropped the exchange-rate date: fx_date always defaulted to today.
create or replace function public.create_purchase_order(p_header jsonb, p_items jsonb)
returns uuid language plpgsql as $$
declare
  ws uuid := (p_header ->> 'workspace_id')::uuid;
  po uuid;
  line_total numeric(18,2);
  rate numeric(18,8) := coalesce((p_header ->> 'fx_rate')::numeric, 1);
begin
  perform pg_advisory_xact_lock(hashtext('po:' || ws::text));
  select id into po from public.purchase_orders where workspace_id = ws and idempotency_key = p_header ->> 'idempotency_key';
  if po is not null then return po; end if;
  select sum(round((i ->> 'quantity')::numeric * (i ->> 'unit_price')::numeric, 2)) into line_total from jsonb_array_elements(p_items) i;
  if line_total is null then raise exception 'A purchase order needs at least one line' using errcode = 'check_violation'; end if;
  insert into public.purchase_orders (workspace_id, vendor_id, contract_id, department_id, number, description, total, currency, fx_rate, fx_date, base_total, requested_by, off_contract, idempotency_key)
  values (ws, (p_header ->> 'vendor_id')::uuid, nullif(p_header ->> 'contract_id', '')::uuid, nullif(p_header ->> 'department_id', '')::uuid,
    'PO-' || lpad(((select count(*) from public.purchase_orders where workspace_id = ws) + 1001)::text, 5, '0'),
    p_header ->> 'description', line_total, p_header ->> 'currency', rate, coalesce((p_header ->> 'fx_date')::date, current_date), round(line_total * rate, 2),
    (p_header ->> 'requested_by')::uuid, coalesce((p_header ->> 'off_contract')::boolean, false), p_header ->> 'idempotency_key')
  returning id into po;
  insert into public.purchase_order_items (workspace_id, po_id, description, quantity, unit_price)
  select ws, po, i ->> 'description', (i ->> 'quantity')::numeric, (i ->> 'unit_price')::numeric from jsonb_array_elements(p_items) i;
  return po;
end $$;

revoke all on function public.create_purchase_order(jsonb, jsonb) from public, anon;
grant execute on function public.create_purchase_order(jsonb, jsonb) to authenticated;
