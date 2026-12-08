-- BYPASSRLS does not grant SQL table access. Fresh hosted projects may not
-- provide Supabase's usual default grants; only the trusted backend needs these.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
-- Keep anon/authenticated privileges and RLS unchanged. New tables must grant
-- backend access in their own migrations rather than inheriting blanket grants.
