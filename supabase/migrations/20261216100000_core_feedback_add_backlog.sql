-- Feedback backlog: a note can be parked for later without closing it. A backlog note is still
-- open work (no `done_at`, no `done_by`), but it is kept out of the Open list and out of
-- Generate prompt, so the next round of work only picks up what is meant for now.

alter table core.feedback drop constraint feedback_status_check;
alter table core.feedback add constraint feedback_status_check
  check (status in ('open', 'backlog', 'done', 'wont_do'));

-- Only the two ways of closing a note carry a close time; open and backlog notes have none.
alter table core.feedback drop constraint feedback_done_has_time;
alter table core.feedback add constraint feedback_done_has_time
  check ((status in ('done', 'wont_do')) = (done_at is not null));
