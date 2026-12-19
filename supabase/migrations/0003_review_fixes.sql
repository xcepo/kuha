-- A photo belongs to one session for life: upload upserts may overwrite the same photo, never re-home it.
create function photos_keep_owner() returns trigger language plpgsql as $$
begin
  if new.session_id <> old.session_id or new.path <> old.path then
    raise exception 'photo % belongs to another session', old.id using errcode = '42501';
  end if;
  return new;
end $$;
create trigger photos_keep_owner before update on photos for each row execute function photos_keep_owner();

-- Expired galleries lose their photos, but the session row stays as the sales record.
alter table sessions add column purged_at timestamptz;
create index sessions_expired_unpurged on sessions (expires_at) where purged_at is null;

-- Sample sales for the demo dashboard studio (no photos). Called by seed.sql and the daily cron.
create function refresh_demo_sales() returns void language plpgsql security definer set search_path = public as $$
declare
  dash constant uuid := '00000000-0000-4000-8000-00000000d000';
  d int; n int; i int; pkg record; t timestamptz;
begin
  if not exists (select 1 from studios where id = dash and is_demo) then return; end if;
  delete from sessions where studio_id = dash;
  for d in 0..13 loop
    n := 6 + floor(random() * 14)::int + (case when extract(isodow from now() - make_interval(days => d)) >= 6 then 10 else 0 end);
    for i in 1..n loop
      select id, minutes, price_php into pkg from packages where studio_id = dash order by random() limit 1;
      exit when pkg.id is null;
      t := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila'
           - make_interval(days => d) + make_interval(hours => 10) + make_interval(mins => floor(random() * 660)::int);
      if t > now() then continue; end if;
      insert into sessions (studio_id, booth_id, package_id, gallery_id, started_at, ends_at, price_php, expires_at, purged_at)
      values (dash,
        (select id from booths where studio_id = dash order by random() limit 1),
        pkg.id, substr(md5(random()::text), 1, 22), t, t + make_interval(mins => pkg.minutes), pkg.price_php,
        t + interval '30 days', now());
    end loop;
  end loop;
end $$;
revoke execute on function refresh_demo_sales() from public, anon, authenticated;
