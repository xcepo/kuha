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
