-- Feedback follow-up: a note closed as done can come back as "not fixed yet" when the fix didn't
-- work, with what is still wrong. It is open work again (no close time), and it keeps the close
-- remark, so the next attempt can see what was tried before.

alter table core.feedback drop constraint feedback_status_check;
alter table core.feedback add constraint feedback_status_check
  check (status in ('open', 'follow_up', 'backlog', 'done', 'wont_do'));

-- Kept after the note is closed again, so a later look shows why it needed a second round.
alter table core.feedback add column follow_up_note text
  check (follow_up_note is null or char_length(btrim(follow_up_note)) between 1 and 1000);

-- A follow-up says what is still wrong, or the next attempt has nothing to go on.
alter table core.feedback add constraint feedback_follow_up_has_note
  check (status <> 'follow_up' or follow_up_note is not null);
