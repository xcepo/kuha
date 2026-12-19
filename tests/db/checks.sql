-- RLS isolation: a member of studio A must not see studio B's rows.
grant usage on schema public, auth to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', '{"studio_name":"A"}'),
  ('00000000-0000-0000-0000-00000000000b', '{"studio_name":"B"}');
insert into booths (studio_id, name, staff_pin_hash)
  select id, name || '-booth', 'x' from studios where name in ('A', 'B');
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  if (select count(*) from studios) <> 1 then raise exception 'RLS: user A sees % studios', (select count(*) from studios); end if;
  if exists (select 1 from booths where name = 'B-booth') then raise exception 'RLS: user A sees studio B booth'; end if;
  if not exists (select 1 from booths where name = 'A-booth') then raise exception 'RLS: user A cannot see own booth'; end if;
end $$;
reset role;

-- Demo: a demo staff member can read the demo studio but cannot write to it.
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000dd', 'demo@kuha.app', '{"skip_studio":"true"}');
insert into members (studio_id, user_id, role) values ('00000000-0000-4000-8000-00000000d000', '00000000-0000-0000-0000-0000000000dd', 'staff');
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-0000000000dd';
do $$ declare n int; begin
  if (select count(*) from packages) <> 2 then raise exception 'demo user should see 2 demo packages'; end if;
  update packages set price_php = 1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'demo staff could update packages'; end if;
end $$;
reset role;
