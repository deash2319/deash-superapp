-- Phone reminders when the aligners have been out for 30 and 60 minutes (ADR-0010).
-- Each break remembers which reminder went out, so a reminder is sent at most once.
alter table aligner.out_breaks
  add column reminded_30_at timestamptz,
  add column reminded_60_at timestamptz;

-- Breaks that may need a reminder: open, live, and not yet reminded at 60 minutes.
create index out_breaks_reminder_idx
  on aligner.out_breaks (started_at)
  where ended_at is null and not is_deleted and reminded_60_at is null;

-- True when some open break is due a reminder now. Breaks open for more than 3 hours are
-- skipped: they are almost always a forgotten "back in" tap, not aligners still out.
create function aligner.has_due_reminder()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from aligner.out_breaks b
    where b.ended_at is null
      and not b.is_deleted
      and b.reminded_60_at is null
      and b.started_at > now() - interval '3 hours'
      and (
        b.started_at <= now() - interval '60 minutes'
        or (b.started_at <= now() - interval '30 minutes' and b.reminded_30_at is null)
      )
  );
$$;

revoke execute on function aligner.has_due_reminder() from public, anon, authenticated;

-- Every minute the database checks; only when a reminder is due does it call the app, which
-- sends the push. Vercel's free plan runs its own cron once a day, too rarely for this.
select cron.schedule(
  'aligner-reminders',
  '* * * * *',
  $$select core.call_cron_route('/api/cron/aligner-reminders') where aligner.has_due_reminder()$$
);
