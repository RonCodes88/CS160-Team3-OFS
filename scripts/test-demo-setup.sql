\set ON_ERROR_STOP on
\ir ../supabase/seed.sql

do $$ begin
  if (select count(*) from public.products) <> 20 then raise exception 'Demo catalog missing'; end if;
  if (select count(*) from public.users) <> 4 then raise exception 'Demo accounts missing'; end if;
  if not exists (select 1 from public.vehicles where status = 'AVAILABLE') then raise exception 'Demo robot missing'; end if;
  if not exists (select 1 from public.addresses where is_default) then raise exception 'Demo address missing'; end if;
end $$;

-- Reseeding must not restore purchased stock or overwrite account/staff edits.
update public.products set stock_quantity = 7, price_cents = 777, is_active = false where sku = 'OFS-0001';
update public.users set password_hash = 'preserve-me', status = 'DISABLED' where email = 'customer.test@ofs.local';
update public.categories set name = 'Keep my name', is_active = false where slug = 'produce';
update public.vehicles set status = 'OFFLINE';
\ir ../supabase/seed.sql
do $$ begin
  if not exists (select 1 from public.products where sku = 'OFS-0001' and stock_quantity = 7 and price_cents = 777 and not is_active) then raise exception 'Reseeding overwrote inventory'; end if;
  if not exists (select 1 from public.users where email = 'customer.test@ofs.local' and password_hash = 'preserve-me' and status = 'DISABLED') then raise exception 'Reseeding overwrote credentials'; end if;
  if not exists (select 1 from public.categories where slug = 'produce' and name = 'Keep my name' and not is_active) then raise exception 'Reseeding overwrote category'; end if;
  if (select count(*) from public.addresses) <> 1 or (select count(*) from public.vehicles) <> 1 then raise exception 'Reseeding duplicated fixtures'; end if;
  if not exists (select 1 from public.vehicles where status = 'OFFLINE') then raise exception 'Reseeding reset robot'; end if;
end $$;

-- Reproduce the peer team's fresh-hosted-project privilege failure.
set role service_role;
select count(*) from public.categories;
select count(*) from public.products;
select count(*) from public.users;
insert into public.categories(name, slug) values ('Permission check', 'permission-check');
update public.categories set name = 'Updated' where slug = 'permission-check';
delete from public.categories where slug = 'permission-check';
reset role;
\echo 'Demo seed, repeat safety, and backend permissions passed.'
