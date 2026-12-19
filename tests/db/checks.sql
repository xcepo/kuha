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

-- I1: an upload upsert must not move an existing photo row to another session or path.
insert into sessions (id, studio_id, booth_id, gallery_id, ends_at, price_php, expires_at)
  select '00000000-0000-4000-8000-0000000000e1', studio_id, id, 'victimgallery000000000', now(), 0, now() + interval '30 days' from booths where name = 'A-booth';
insert into sessions (id, studio_id, booth_id, gallery_id, ends_at, price_php, expires_at)
  select '00000000-0000-4000-8000-0000000000e2', studio_id, id, 'attackgallery000000000', now(), 0, now() + interval '30 days' from booths where name = 'B-booth';
insert into photos (id, session_id, kind, path) values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000e1', 'shot', 'a/victim.jpg');
do $$ begin
  begin
    insert into photos (id, session_id, kind, path) values ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000e2', 'shot', 'b/attack.jpg')
      on conflict (id) do update set session_id = excluded.session_id, path = excluded.path, kind = excluded.kind;
  exception when others then null; end;
  if (select session_id from photos where id = '00000000-0000-4000-8000-0000000000f1') <> '00000000-0000-4000-8000-0000000000e1' then
    raise exception 'I1: photo row was moved to another session';
  end if;
end $$;

-- C1: the public demo dashboard login must not see sessions (and so galleries) from the public demo kiosk.
insert into sessions (studio_id, booth_id, gallery_id, ends_at, price_php, expires_at)
  select studio_id, id, 'demokioskvisitor000000', now(), 0, now() + interval '1 day' from booths where id = '00000000-0000-4000-8000-00000000d001';
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-0000000000dd';
do $$ begin
  if exists (select 1 from sessions where gallery_id = 'demokioskvisitor000000') then
    raise exception 'C1: demo dashboard user can see a demo kiosk visitor session';
  end if;
  if (select count(*) from sessions) = 0 then raise exception 'C1: demo dashboard should show seeded sample sales'; end if;
end $$;
reset role;

-- Seed re-run after the demo user signed up normally (got its own studio): it ends up only in the demo studio.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d2', 'demo2@kuha.app');
update auth.users set email = 'old-demo@kuha.app' where email = 'demo@kuha.app';
update auth.users set email = 'demo@kuha.app' where id = '00000000-0000-0000-0000-0000000000d2';
\i supabase/seed.sql
do $$ begin
  if (select count(*) from members where user_id = '00000000-0000-0000-0000-0000000000d2') <> 1
     or not exists (select 1 from members where user_id = '00000000-0000-0000-0000-0000000000d2' and studio_id = '00000000-0000-4000-8000-00000000d000' and role = 'staff') then
    raise exception 'demo user should be staff of the demo studio only';
  end if;
end $$;
