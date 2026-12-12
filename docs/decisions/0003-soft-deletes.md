# ADR-0003: Soft deletes on every table
Date: 2026-10-22 · Status: accepted (2026-12-12)

Context: Deletes should be reversible. Data is shared by two people, and imports must stay idempotent.

Options:
- A) Hard `DELETE`, with backups as the safety net.
- B) `is_deleted` flag on every table; repositories filter.
- C) Flag plus a separate archive table.

Decision: B.
- Columns on every table (including `core`, except `core.heartbeat`): `is_deleted boolean not null default false`, `deleted_at timestamptz`, `deleted_by uuid`.
- Repositories set the flag and filter `is_deleted = false` on reads. Filtering lives in repositories, not scattered in use cases.
- RLS stays membership-only; it does not hide deleted rows (keeps undelete and imports possible).
- `DELETE` is revoked from `authenticated`. Only the service role (imports, retention jobs) can hard delete.
- Unique keys become partial unique indexes `where not is_deleted`, including `(household_id, source, source_ref)`. A re-import skips rows that are soft-deleted so deleted items don't come back.
- Dropping a whole app is unaffected (drop migration of its schema).
- pgTAP checks per table: authenticated `DELETE` denied; soft delete hides the row from the default read; the partial unique index allows re-creating after a delete.

Consequences: Easy undelete and safer for a two-person household. Every query and index needs the filter; deleted rows and their files still use the 500 MB / 1 GB free-tier quota until a retention job exists (Parking lot).

`core.heartbeat` is exempt: it is an insert-only log.
