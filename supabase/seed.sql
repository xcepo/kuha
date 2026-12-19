-- Demo studio for the portfolio site. Re-runnable.
insert into studios (id, name, is_demo) values ('00000000-0000-4000-8000-00000000d000', 'Demo Studio', true)
  on conflict (id) do update set name = excluded.name, is_demo = true;

-- token_hash = bcrypt('public-demo-booth'): the demo token is public by design (src/lib/demo.ts).
-- staff_pin_hash is a random unknown PIN: the demo never needs one.
insert into booths (id, studio_id, name, token_hash, staff_pin_hash) values
  ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d000', 'Demo Booth',
   '$2b$10$kaRORznc9BzTFRnY3a3QjuXKqcrpxtI0dQQJkOQ2PM0DyAaHrIebG', '$2b$10$yyM/UJ/xObzT0iAJucXAYe33az9flypPN0dNTRy2LLjYL4FUsAvg6')
  on conflict (id) do update set token_hash = excluded.token_hash;

insert into packages (id, studio_id, name, minutes, price_php, retake_limit, prints) values
  ('00000000-0000-4000-8000-00000000d101', '00000000-0000-4000-8000-00000000d000', 'Solo 15 min', 15, 299, 2, 1),
  ('00000000-0000-4000-8000-00000000d102', '00000000-0000-4000-8000-00000000d000', 'Barkada 30 min', 30, 799, 4, 2)
  on conflict (id) do nothing;

-- Paths starting with "/" are served from public/ (see api/kiosk/config).
insert into frames (id, studio_id, name, preset, image_path) values
  ('00000000-0000-4000-8000-00000000d201', '00000000-0000-4000-8000-00000000d000', 'Sunset strip', 'strip4', '/demo-frames/sunset-strip.png'),
  ('00000000-0000-4000-8000-00000000d202', '00000000-0000-4000-8000-00000000d000', 'Barkada grid', 'grid2x2', '/demo-frames/barkada-grid.png'),
  ('00000000-0000-4000-8000-00000000d203', '00000000-0000-4000-8000-00000000d000', 'Polaroid', 'single', '/demo-frames/polaroid.png')
  on conflict (id) do nothing;

-- Read-only dashboard demo: create the user demo@kuha.app in Supabase Auth with
-- user metadata {"skip_studio": "true"}, then run this seed again to link it as staff.
insert into members (studio_id, user_id, role)
  select '00000000-0000-4000-8000-00000000d000', id, 'staff' from auth.users where email = 'demo@kuha.app'
  on conflict do nothing;
