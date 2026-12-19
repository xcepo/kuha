-- Demo data for the portfolio site. Re-runnable.
-- Two studios on purpose: the public kiosk demo writes real visitor photos to the "kiosk" studio,
-- and the public demo dashboard login reads only the "dashboard" studio (sample sales, no photos).

-- Kiosk demo studio (src/lib/demo.ts). Nobody can sign in to it.
insert into studios (id, name, is_demo) values ('00000000-0000-4000-8000-00000000d0a0', 'Demo Studio', true)
  on conflict (id) do update set name = excluded.name, is_demo = true;

-- token_hash = bcrypt('public-demo-booth'): the demo token is public by design (src/lib/demo.ts).
-- staff_pin_hash is a random unknown PIN: the demo never needs one.
insert into booths (id, studio_id, name, token_hash, staff_pin_hash) values
  ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d0a0', 'Demo Booth', '$2b$10$kaRORznc9BzTFRnY3a3QjuXKqcrpxtI0dQQJkOQ2PM0DyAaHrIebG', '$2b$10$yyM/UJ/xObzT0iAJucXAYe33az9flypPN0dNTRy2LLjYL4FUsAvg6')
  on conflict (id) do update set studio_id = excluded.studio_id, token_hash = excluded.token_hash;

insert into packages (id, studio_id, name, minutes, price_php, retake_limit, prints) values
  ('00000000-0000-4000-8000-00000000d101', '00000000-0000-4000-8000-00000000d0a0', 'Solo 15 min', 15, 299, 1, 1)
  on conflict (id) do update set studio_id = excluded.studio_id, retake_limit = 1;
delete from packages where id = '00000000-0000-4000-8000-00000000d102';

-- Paths starting with "/" are served from public/ (see api/kiosk/config).
insert into frames (id, studio_id, name, preset, image_path) values
  ('00000000-0000-4000-8000-00000000d201', '00000000-0000-4000-8000-00000000d0a0', 'Sunset strip', 'strip4', '/demo-frames/sunset-strip.png'),
  ('00000000-0000-4000-8000-00000000d202', '00000000-0000-4000-8000-00000000d0a0', 'Barkada grid', 'grid2x2', '/demo-frames/barkada-grid.png'),
  ('00000000-0000-4000-8000-00000000d203', '00000000-0000-4000-8000-00000000d0a0', 'Polaroid', 'single', '/demo-frames/polaroid.png')
  on conflict (id) do update set studio_id = excluded.studio_id;

-- Dashboard demo studio: what "Try the dashboard" shows.
insert into studios (id, name, is_demo) values ('00000000-0000-4000-8000-00000000d000', 'Demo Studio', true)
  on conflict (id) do update set name = excluded.name, is_demo = true;

insert into booths (id, studio_id, name, staff_pin_hash, last_seen_at) values
  ('00000000-0000-4000-8000-00000000d011', '00000000-0000-4000-8000-00000000d000', 'Booth 1', '$2b$10$yyM/UJ/xObzT0iAJucXAYe33az9flypPN0dNTRy2LLjYL4FUsAvg6', null),
  ('00000000-0000-4000-8000-00000000d012', '00000000-0000-4000-8000-00000000d000', 'Booth 2', '$2b$10$yyM/UJ/xObzT0iAJucXAYe33az9flypPN0dNTRy2LLjYL4FUsAvg6', null)
  on conflict (id) do nothing;

insert into packages (id, studio_id, name, minutes, price_php, retake_limit, prints) values
  ('00000000-0000-4000-8000-00000000d111', '00000000-0000-4000-8000-00000000d000', 'Solo 15 min', 15, 299, 2, 1),
  ('00000000-0000-4000-8000-00000000d112', '00000000-0000-4000-8000-00000000d000', 'Barkada 30 min', 30, 799, 4, 2)
  on conflict (id) do nothing;

insert into frames (id, studio_id, name, preset, image_path) values
  ('00000000-0000-4000-8000-00000000d211', '00000000-0000-4000-8000-00000000d000', 'Sunset strip', 'strip4', '/demo-frames/sunset-strip.png'),
  ('00000000-0000-4000-8000-00000000d212', '00000000-0000-4000-8000-00000000d000', 'Barkada grid', 'grid2x2', '/demo-frames/barkada-grid.png'),
  ('00000000-0000-4000-8000-00000000d213', '00000000-0000-4000-8000-00000000d000', 'Polaroid', 'single', '/demo-frames/polaroid.png')
  on conflict (id) do nothing;

-- Sample sales for the last 14 days (refreshed daily by the cleanup cron).
select refresh_demo_sales();

-- Read-only dashboard demo: create the user demo@kuha.app in Supabase Auth, then run this seed again.
-- Signup gives every new user their own studio; remove the demo user's so it only sees the demo studio.
delete from studios where id in (
  select m.studio_id from members m join auth.users u on u.id = m.user_id
  where u.email = 'demo@kuha.app' and m.role = 'owner');
insert into members (studio_id, user_id, role)
  select '00000000-0000-4000-8000-00000000d000', id, 'staff' from auth.users where email = 'demo@kuha.app'
  on conflict do nothing;
