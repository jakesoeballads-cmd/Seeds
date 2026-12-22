#!/bin/bash
# Tes RLS antar-akun di Postgres lokal sementara (tidak menyentuh Supabase).
# Butuh Postgres terpasang (initdb, pg_ctl, psql). Jalankan: npm run tes:rls
set -euo pipefail
cd "$(dirname "$0")/../.."
T=$(mktemp -d); P=55439
trap 'pg_ctl -D "$T/pg" stop -m immediate >/dev/null 2>&1; rm -rf "$T"' EXIT
initdb -D "$T/pg" -A trust -U postgres >/dev/null
pg_ctl -D "$T/pg" -o "-p $P -k $T -c listen_addresses=''" -l "$T/log" start >/dev/null
q() { psql -h "$T" -p $P -U postgres -d postgres -q -v ON_ERROR_STOP=1 "$@"; }
q -f supabase/tes/shim.sql >/dev/null
for f in schema tahap2-benih tahap2-sosial $(ls supabase | sed -n 's/^\(tahap[0-9]*-.*\)\.sql$/\1/p' | grep -v '^tahap2-' | sort -t p -k2 -n); do
  sed '/create extension if not exists pg_cron/d' "supabase/$f.sql" | q >/dev/null 2>"$T/err" || { echo "Migrasi gagal: $f"; cat "$T/err"; exit 1; }
done
for t in katalog bank-sampah koperasi toko-wisata relawan-servis lumbung-foodbank-persemaian buku-lainnya; do
  if ! cat supabase/tes/bantu.sql "supabase/tes/$t.sql" | q 2>&1 | sed -nE 's/.*(NOTICE|ERROR):  /\1 /p'; then
    echo "GAGAL di tes $t"; exit 1
  fi
done
echo "Semua tes RLS lolos."
