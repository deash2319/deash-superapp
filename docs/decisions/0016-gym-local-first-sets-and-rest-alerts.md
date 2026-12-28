# ADR-0016: Gym sets saved on the phone first, and rest alerts by push
Date: 2026-12-16 · Status: proposed

Context: Logging a set waited for a server action and then a full re-read of the overview, two
round trips, so each set lagged, and with weak gym signal it hung or failed (feedback 15 Dec).
The rest timer only buzzed with the screen on: web timers stop when an iPhone locks.

Options for sets:
- A) Keep saving each set before showing it. Simple, but slow and fragile at the gym.
- B) Save the whole workout at the end. Fast, but a dead phone or closed tab loses the session.
- C) Show each change at once, keep it in a queue on the phone (localStorage), and send it in the
  background one by one, retrying every few seconds and when the phone is back online.

Options for rest alerts:
- A) A browser timer and notification. Stops when the phone locks; useless in a pocket.
- B) Web push from a server schedule. pg_cron runs every minute, up to half a 2-minute rest late.
- C) Web push from pg_cron's seconds schedule ('10 seconds'), calling the app only when due.

Decision: sets C, alerts C.
- `fitness-set-queue.entity.ts` folds and applies queued changes; `useSetQueue` sends them.
  `logSet` takes the phone's set id and time, so a set sent twice is saved once and a late send
  keeps the real time; `updateSet` changes a set's weight and reps.
- Finish waits for the queue; with no signal it says the sets are still on the phone.
- `fitness.rest_alerts` holds one pending alert per person, private to them (like ADR-0008).
  The job checks every 10 seconds, sends through ADR-0010's push sender, and drops alerts more
  than two minutes late.

Consequences: logging never waits on the network, and nothing is lost if the phone dies mid
workout. Two phones logging the same workout could each queue sets; the numbering follows save
order. The queue lives in one browser, so changes made offline show on the other phone only once
sent. The 10-second job is a cheap `exists` query; the app is called only when an alert is due.
