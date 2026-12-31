# TODO — Phase 0

## Claude
- [ ] Health, if wanted later: keep half-logged-day answers in a table so both laptops agree; a short recap by the AI; a history of targets; "felt unworked twice" suggesting another lift; one AI pass to give old meals their kinds of food (needs Deon's yes: it sends their names to Google)
- [ ] Calendar: after the deploy, unschedule the old summary jobs `calendar-summary-today` and `calendar-summary-week` (`calendar-summary-due` does both)
- [ ] Wedding: after the deploy, drop guests.rsvp, guests.check_back_on, the four-argument save_rsvp and the old keys in wedding_public.page
- [ ] Wedding: planner screens for templates, codes and WhatsApp drafts (groups are done)
- [ ] Our Hub assistant: record the model and token counts on each run once `src/integrations/ai` reports them (ADR-0014)
- [ ] Integrations screen (after wireframe approval; Settings now holds the hub's home style)
- [ ] Money: read PDF statements with the AI helper
- [ ] Calendar: add Singapore's 2028 public holidays to `calendar-holiday.entity.ts` once MOM announces them (around June 2027)

## Deon (in this order)
- [ ] Health, after the next deploy: on the laptop, open each of its five pages on your real data. In This week, answer a half-logged day; in Plan, ask the coach, drag a thread, start it, then Undo; in Body, mark a few parts and save. On the phone, use How your body feels in Fitness, and log a meal in Macros to see whether its kinds of food are right. Accept or change ADR-0028 and the ADR-0005 and ADR-0021 amendments
- [ ] Calendar on a laptop, after the next deploy: open List and Month, click an event, edit it, and jump to a day from the small month; in Week, go forward and back, click an empty spot and add something, then drag over two hours; on the phone, try Week's arrows and Month's Add on this day; tap a badge to hide its events, then Show all; type something at the same time as a plan and see "You have …"; in Week, drag a plan to another day and press Undo, drag one's bottom edge, and drag one of a repeat and pick Just this one; see New Year's Day on 1 January, and tick Settings → Show free evenings; then Settings → Calendar on a laptop → Phone view, and back to Wide. Accept or change ADR-0027
- [ ] Calendar, after the next deploy: tap ✕ on a repeat, pick just this one, then Undo; edit an event and press Undo; then change something on one phone, open Calendar on the other, and see it there; then edit one event on both phones and try Use the latest and Keep mine; then add something from 10pm to 10am and see "until 10am" on the next day
- [ ] Glass in the apps, after the next deploy: open each app on the laptop, try one form in each, and the sun and moon switch; then set Phone to Glass for a day and see if scrolling stays smooth. Accept or change ADR-0026
- [ ] A sharper copy of the Snowy valley photo (2,400 px or wider) for `public/hub/valley.webp`; today's is 1,023 px and looks soft on a large screen
- [ ] Money, after the next deploy: Settings → Us, set the usual split of each category (all start at 50/50); then log one bill you paid and one Ash paid. Accept or change ADR-0022
- [ ] Money, after the next deploy: Us → Friends, add one thing friends owe you and record a part payment; check it shows on both phones. Accept or change ADR-0024
- [ ] Wedding: set the wedding date, reply-by date and dinner limit; put the waitlist in order
- [ ] Set `WEDDING_GUEST_HASH_SECRET` in Vercel (any long random string; not set as of 21 Dec), and add `wedding_public` to the exposed schemas in Supabase Data API settings
- [ ] Then: `select wedding.seed_test_guests();` in the SQL editor, open /rsvp with TestFamily1, TestClose1 and TestFriend1 on both phones, and `select wedding.turn_off_test_guests();` when done
- [ ] Wedding: open Guests → Groups and mark VIP (and any other role) as Role; set the dinner limit on the meter and go through the "Same name" filter
- [ ] Wedding: try the planner and the guest page on both phones (plan of 20 Dec, Task 0)
- [ ] Sign-in: check Supabase → Authentication → Hooks → Custom Access Token is on (`core.custom_access_token_hook`), then merge PR #95 or say no (ADR-0015)
- [ ] Try Aligner's album photos and the Ask answers from every app on both phones after the next deploy
- [ ] Aligner: try time out left and "When did you put them back in?" on the phone
- [ ] Aligner: try the smile calendar, week strip and tray recap on both phones; then the 22 Dec feedback fixes (week strip follows the arrows, tap a tray for View week or View month, alignment points in AI compare)
- [ ] After the next deploy: try the release-review fixes on both phones (Fitness: finish an old workout; Money: edit an itemised bill, remove a payment; Wedding: edit a guest who answered)
- [ ] Calendar: turn on summaries in Calendar Settings on both phones
- [ ] Money: after the next deploy, add your cards in Cards on both phones, tick a check on the other person's card, and try an MCC in "Does a card earn here?"; then open Money from its Home Screen icon, Settings, Turn on reminders, Send a test (on both phones)
- [ ] After the next deploy: Ashleigh opens Aligner from its Home Screen icon, Settings, Turn on reminders, then Send a test
- [ ] Fitness rest alerts reach no phone yet: open Fitness from its Home Screen icon, Me, Rest alerts, Turn on, Send a test
- [ ] Test the 17 Dec fixes on the phone, then close their notes on the hub (each has a remark ready): Aligner goal line, Fitness alerts hint and exercise order, Macros fixes of #101
- [ ] After the next deploy: Edit note and remarks on open notes in Feedback, and Settings without the Appearance card; then close the 22 Dec notes
- [ ] Fitness, after the next deploy: log a run from a past day and a dance session, check the day in Macros, and say if the dance shares (cypher 30%, class 60%, choreography 80%) feel right. Accept or change the ADR-0005 amendment of 30 Dec
- [ ] Fitness, after the next deploy: open an old workout in History, change a set and the date, check the day in Macros; then delete one and press Undo
- [ ] Fitness, after the next deploy: check the old bodyweight sets that have a weight on them; if it was not added weight, change it in History
- [ ] Fitness, after the next deploy: check the 3-rep maxes in Me look right, and rebuild the routine to see the coach use lifts that are new to your list
- [ ] Fitness, after the next deploy: Today, Ask the coach for today; say if the plans fit the minutes and what you trained
- [ ] Fitness, after the next deploy: save how your body feels from Today, then open What the coach is told in Ask the coach for today and check the list
- [ ] Fitness: after the next deploy, try a Plank or Side plank from the library (timed, in seconds) and the Add exercise headings. The old custom "Side planks" stays as reps
- [ ] Macros: after the next deploy, try the new estimate on a few meals against ChatGPT, and Add several photos; send any meal that is still far off (photo + both answers)
- [ ] Accept or change the proposed ADRs: 0005 (Fitness data model), 0006 (UI primitives), 0007 (memory repositories), 0013 (who sees whose data), 0014 (private Ask history), 0015 (server loads, household in the token), 0016 (Fitness local-first sets, rest alerts), 0017 (activity burns in core)
- [ ] Delete the Supabase secret key that was pasted into chat, if still active
- [ ] Approve the Settings and Integrations wireframes (then Claude builds them)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
