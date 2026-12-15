#!/usr/bin/env bash
# Teste supabase/partage.sql sur un Postgres jetable (local ou machine GitHub).
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
DIR=$(mktemp -d /var/tmp/paddock-pg.XXXX)
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
trap 'as_pg "$BIN/pg_ctl -D $DIR/data stop -m fast" >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
as_pg "$BIN/initdb -D $DIR/data -A trust -U postgres" >/dev/null
as_pg "$BIN/pg_ctl -D $DIR/data -o \"-k $DIR -p 5498 -c listen_addresses=\" -l $DIR/log -w start" >/dev/null
psql -h "$DIR" -p 5498 -U postgres -q -v ON_ERROR_STOP=1 -f supabase/partage.test.sql 2>&1 | grep -v NOTICE
