#!/usr/bin/env bash
# Loads a dump into an EMPTY database. Usage: scripts/restore.sh <folder> <connection-string>
set -euo pipefail
dir=$1
url=$2
psql \
  --single-transaction \
  --variable ON_ERROR_STOP=1 \
  --file "$dir/roles.sql" \
  --file "$dir/schema.sql" \
  --command 'SET session_replication_role = replica' \
  --file "$dir/data.sql" \
  --dbname "$url"
