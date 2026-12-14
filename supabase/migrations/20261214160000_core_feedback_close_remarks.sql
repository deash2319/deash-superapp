-- Closing a feedback note: it can be closed as done or as won't do, with a remark that says what
-- was done or why not. One remark per note is enough for two people; there is no comment thread.
-- `done_at` and `done_by` keep their names and now mean "closed at" and "closed by" for both.

alter table core.feedback drop constraint feedback_status_check;
alter table core.feedback add constraint feedback_status_check
  check (status in ('open', 'done', 'wont_do'));

alter table core.feedback drop constraint feedback_done_has_time;
alter table core.feedback add constraint feedback_done_has_time
  check ((status <> 'open') = (done_at is not null));

-- Kept when a note is opened again, so the next close starts from it.
alter table core.feedback add column close_remark text
  check (close_remark is null or char_length(btrim(close_remark)) between 1 and 1000);

-- Saying no to an idea needs a reason, so the person who wrote it knows it was not forgotten.
alter table core.feedback add constraint feedback_wont_do_has_remark
  check (status <> 'wont_do' or close_remark is not null);
