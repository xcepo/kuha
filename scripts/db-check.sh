#!/usr/bin/env bash
# Applies all migrations (+ seed) to a throwaway local Postgres with Supabase stubs. Usage: bash scripts/db-check.sh
set -euo pipefail
# initdb refuses root: re-run as postgres on a readable copy
if [ "$(id -u)" = 0 ]; then T=$(mktemp -d); cp -r supabase tests "$T"; chown -R postgres "$T"; cd "$T"; exec runuser -u postgres -- bash -c "cd $T && bash -s" < "$OLDPWD/scripts/db-check.sh"; fi
DIR=$(mktemp -d); trap 'pg_ctl -D "$DIR" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
"$BIN/initdb" -D "$DIR" -U postgres >/dev/null
"$BIN/pg_ctl" -D "$DIR" -o "-k $DIR -p 54329 -c listen_addresses=''" -l "$DIR/log" start >/dev/null
P="psql -h $DIR -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c 'create role anon; create role authenticated; create role service_role;'
$P -f tests/db/supabase-stub.sql
for f in supabase/migrations/*.sql; do $P -f "$f"; done
[ -f supabase/seed.sql ] && $P -f supabase/seed.sql
[ -f tests/db/checks.sql ] && $P -f tests/db/checks.sql
echo "db-check: OK"
