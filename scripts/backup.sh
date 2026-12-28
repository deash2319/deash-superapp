#!/usr/bin/env bash
# Dumps the database. Usage: scripts/backup.sh --remote|--local <output-folder>
# Storage files (photos) are not included.
set -euo pipefail
target=$1
out=$2
mkdir -p "$out"
pnpm exec supabase db dump "$target" --role-only -f "$out/roles.sql"
pnpm exec supabase db dump "$target" -f "$out/schema.sql"
# Supabase-managed vector tables cannot be written back by the `postgres` role.
pnpm exec supabase db dump "$target" --data-only --use-copy -f "$out/data.sql" \
  -x storage.buckets_vectors -x storage.vector_indexes
