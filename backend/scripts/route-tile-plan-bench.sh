#!/usr/bin/env bash
# Measures the ordinary route tile and the route bounds (RouteRepository.mvtTile, bounds) under
# PostgreSQL's generic and custom plans (docs/LEDGER_*.md API-309). No Quarkus, no container: the
# statements are transcribed by hand and played by psql, PREPARE then EXECUTE.
#
#   backend/scripts/route-tile-plan-bench.sh synthetic [concentre disperse realiste concentre-x5]
#       A throwaway PostgreSQL under backend/target/plan-bench: Flyway's migrations, then one
#       database per data set. PG_BIN names the directory of PostgreSQL 18's binaries, with PostGIS;
#       without it, macOS arm64 only, both are downloaded from conda-forge into the same folder.
#
#   PGHOST=… PGPORT=… PGUSER=… PGDATABASE=… backend/scripts/route-tile-plan-bench.sh copy --this-is-a-copy
#       An existing database, already restored from a dump. Read-only session; prints ranks, volumes
#       and timings, never a name, an id or a coordinate. Never point it at production: it runs
#       hundreds of heavy statements.
#
# Report: backend/target/plan-bench/report-<mode>.md. The figures and the decision rule:
# docs/research/2026-12-26-mesure-tuile-ordinaire-plan-generique.md.
set -euo pipefail

backend="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
here="$backend/scripts/route-tile-plan-bench"
work="$backend/target/plan-bench"
port="${PLAN_BENCH_PORT:-55499}"
export LC_ALL=C

usage() {
  sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit 2
}

# PostgreSQL, its JIT and PostGIS from conda-forge, in $work/pg only. That build of PostGIS is the
# first there with ST_AsMVT (protobuf-c), and it takes PostgreSQL 18.6: production runs 18.1 and 3.6.1.
install_postgres() {
  [ -x "$work/pg/bin/postgres" ] && return
  if [ "$(uname -sm)" != "Darwin arm64" ]; then
    echo "Set PG_BIN to the bin directory of a PostgreSQL 18 that has PostGIS." >&2
    exit 1
  fi
  mkdir -p "$work/dl" "$work/home"
  local archive="$work/dl/micromamba.tar.bz2"
  curl -fsSL -o "$archive" \
    https://api.anaconda.org/download/conda-forge/micromamba/2.3.3/osx-arm64/micromamba-2.3.3-0.tar.bz2
  echo "bd5b8d3f151c3ad2d92f0fb918806543d713c7f67895c020db4041097a7f004d  $archive" | shasum -a 256 -c - >&2
  tar xjf "$archive" -C "$work/dl" bin/micromamba
  HOME="$work/home" MAMBA_ROOT_PREFIX="$work/mamba" "$work/dl/bin/micromamba" create -y --no-rc \
    -p "$work/pg" -c conda-forge --override-channels \
    postgresql=18.6 postgresql-jit=18.6 postgis=3.6.2=h8050a39_2 >&2
  # The package puts PostGIS's extension files where this PostgreSQL does not look.
  (cd "$work/pg/share/extension" && for f in ../postgresql/extension/postgis.control \
    ../postgresql/extension/postgis--*; do ln -sf "$f" .; done)
}

synthetic() {
  if [ -z "${PG_BIN:-}" ]; then
    install_postgres
    PG_BIN="$work/pg/bin"
  fi
  export PATH="$PG_BIN:$PATH"
  export PGHOST=127.0.0.1 PGPORT="$port" PGUSER=bench PGDATABASE=postgres
  unset PGPASSWORD PGSERVICE PGOPTIONS
  local data="$work/data"
  if [ ! -f "$data/PG_VERSION" ]; then
    initdb -D "$data" -U bench -A trust -E UTF8 --no-sync >/dev/null
  fi
  trap 'pg_ctl -D "$work/data" -m fast stop >/dev/null || true' EXIT
  # TCP on the loopback only: the path of a Unix socket is limited to a hundred characters.
  # The rest is PostgreSQL's defaults, which are production's; fsync does not matter to a read.
  HOME="$work" pg_ctl -D "$data" -l "$work/postgres.log" -w -o "-p $port -c fsync=off \
    -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start >/dev/null

  if ! has_database tp_schema; then
    createdb tp_building
    ls "$backend/src/main/resources/db/migration" | sort -V | while read -r migration; do
      psql -X -q -1 -v ON_ERROR_STOP=1 -d tp_building \
        -f "$backend/src/main/resources/db/migration/$migration" >/dev/null 2>"$work/migration.err" \
        || { echo "$migration" >&2; cat "$work/migration.err" >&2; exit 1; }
    done
    psql -X -q -c 'alter database tp_building rename to tp_schema'
  fi

  [ $# -gt 0 ] || set -- realiste concentre disperse concentre-x5
  local set kind scale db databases=()
  for set in "$@"; do
    case "$set" in
      concentre | disperse | realiste) kind="$set" scale=1 ;;
      concentre-x5) kind=concentre scale=5 ;;
      *) usage ;;
    esac
    db="tp_${set//-/_}"
    if ! has_database "$db"; then
      echo "Filling $set…" >&2
      dropdb --if-exists tp_building 2>/dev/null
      createdb -T tp_schema tp_building
      psql -X -q -v ON_ERROR_STOP=1 -v kind="$kind" -v scale="$scale" -d tp_building \
        -f "$here/dataset.sql" >/dev/null
      psql -X -q -c "alter database tp_building rename to $db"
    fi
    databases+=("$set=$db")
  done
  node "$here/measure.mjs" synthetic "$work" "${databases[@]}"
}

has_database() {
  [ "$(psql -X -At -c "select count(*) from pg_database where datname = '$1'")" = 1 ]
}

copy() {
  if [ "${1:-}" != "--this-is-a-copy" ] || [ -z "${PGHOST:-}" ] || [ -z "${PGDATABASE:-}" ]; then
    echo "copy needs PGHOST and PGDATABASE, and --this-is-a-copy: never run it on production." >&2
    exit 2
  fi
  if [ -n "${PG_BIN:-}" ]; then export PATH="$PG_BIN:$PATH"; fi
  export PGOPTIONS="-c default_transaction_read_only=on"
  mkdir -p "$work"
  node "$here/measure.mjs" copy "$work" "copie=$PGDATABASE"
}

mode="${1:-}"
[ $# -gt 0 ] && shift
case "$mode" in
  synthetic) synthetic "$@" ;;
  copy) copy "$@" ;;
  *) usage ;;
esac
