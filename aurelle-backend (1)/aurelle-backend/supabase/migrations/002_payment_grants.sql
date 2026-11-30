-- Inserting a payment needs the id sequence as well as the table.
-- Without this, "Record confirmed payment" fails with: permission denied for sequence payments_id_seq
grant select, insert, update, delete on public.requests, public.payments to authenticated;
grant usage, select on sequence public.payments_id_seq to authenticated;
