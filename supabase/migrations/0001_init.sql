-- Kuha initial schema. Writes from kiosks go through service-role API routes;
-- dashboard users read/write only their own studio via RLS.

create table studios (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table members (
  studio_id uuid not null references studios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  primary key (studio_id, user_id)
);

create table booths (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references studios(id) on delete cascade,
  name text not null,
  pair_code text unique,
  token_hash text,
  staff_pin_hash text not null,
  last_seen_at timestamptz
);

create table frames (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references studios(id) on delete cascade,
  name text not null,
  image_path text not null,
  preset text not null check (preset in ('strip4', 'grid2x2', 'single'))
);

create table packages (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references studios(id) on delete cascade,
  name text not null,
  minutes int not null check (minutes between 1 and 120),
  price_php int not null check (price_php >= 0),
  retake_limit int not null default 2 check (retake_limit >= 0),
  prints int not null default 1 check (prints >= 0)
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references studios(id) on delete cascade,
  booth_id uuid not null references booths(id) on delete cascade,
  package_id uuid references packages(id) on delete set null,
  gallery_id text not null unique,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  price_php int not null,
  expires_at timestamptz not null
);
create index sessions_studio_started on sessions (studio_id, started_at desc);

create table photos (
  id uuid primary key, -- generated on the kiosk so retried uploads upsert
  session_id uuid not null references sessions(id) on delete cascade,
  kind text not null check (kind in ('shot', 'composite')),
  path text not null,
  created_at timestamptz not null default now()
);

-- security definer avoids RLS recursion on members
create function is_member(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where studio_id = s and user_id = auth.uid())
$$;

create function is_owner(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where studio_id = s and user_id = auth.uid() and role = 'owner')
$$;

alter table studios enable row level security;
alter table members enable row level security;
alter table booths enable row level security;
alter table frames enable row level security;
alter table packages enable row level security;
alter table sessions enable row level security;
alter table photos enable row level security;

create policy studios_read on studios for select using (is_member(id));
create policy studios_write on studios for update using (is_owner(id));
create policy members_read on members for select using (is_member(studio_id));

create policy booths_read on booths for select using (is_member(studio_id));
create policy booths_write on booths for all using (is_owner(studio_id)) with check (is_owner(studio_id));
create policy frames_read on frames for select using (is_member(studio_id));
create policy frames_write on frames for all using (is_owner(studio_id)) with check (is_owner(studio_id));
create policy packages_read on packages for select using (is_member(studio_id));
create policy packages_write on packages for all using (is_owner(studio_id)) with check (is_owner(studio_id));
create policy sessions_read on sessions for select using (is_member(studio_id));
create policy photos_read on photos for select
  using (exists (select 1 from sessions s where s.id = session_id and is_member(s.studio_id)));

-- Signup: every new user gets their own studio as owner.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if coalesce(new.raw_user_meta_data->>'skip_studio', '') = 'true' then return new; end if;
  insert into studios (name) values (coalesce(new.raw_user_meta_data->>'studio_name', 'My Studio')) returning id into sid;
  insert into members (studio_id, user_id, role) values (sid, new.id, 'owner');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Private buckets: photos (customer shots) and frames (studio frame PNGs).
insert into storage.buckets (id, name, public) values ('photos', 'photos', false), ('frames', 'frames', false)
  on conflict (id) do nothing;
-- frames/{studio_id}/... readable/writable by that studio's members
create policy frames_obj_read on storage.objects for select
  using (bucket_id = 'frames' and is_member(((storage.foldername(name))[1])::uuid));
create policy frames_obj_write on storage.objects for insert
  with check (bucket_id = 'frames' and is_owner(((storage.foldername(name))[1])::uuid));
