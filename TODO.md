# TODO — Phase 0

## Claude
- [ ] Wedding: after the guest page ships, a migration that drops the invites' old columns (attends_church, attends_dinner, rsvp, dietary, dietary_other)
- [ ] Wedding: planner screens for groups, categories, templates, codes and WhatsApp drafts
- [ ] Our Hub assistant: add Calendar, Money, Macros, Fitness and Wedding as sources, each read labelling whose data is whose with ADR-0013's scope (both people for all but Money; the asker's Mine, Us and Split only for Money)
- [ ] Our Hub assistant: record the model and token counts on each run once `src/integrations/ai` reports them (ADR-0014)
- [ ] Calendar: run the old deashcal import (dry run first), then turn on summaries in Calendar Settings on both phones after the next deploy
- [ ] Calendar: read and write Supabase (repositories, server actions, realtime); hub cards (#11)
- [ ] Settings and Integrations screens (after wireframe approval)
- [ ] Money: read PDF statements with the AI helper

## Deon (in this order)
- [ ] Wedding dinner plan: set the dinner limit on the meter, go through the "Same name" filter (merge or rename), and accept or change ADR-0019
- [ ] Wedding guest page: try the current planner on both phones first (plan of 20 Dec, Task 0), then review the branch and accept or change ADR-0018
- [ ] Set `WEDDING_GUEST_HASH_SECRET` in Vercel (any long random string), and add `wedding_public` to the exposed schemas in Supabase Data API settings
- [ ] After the deploy: `select wedding.seed_test_guests();` in the SQL editor, then open /rsvp with TestFamily1, TestClose1 and TestFriend1 on both phones; `select wedding.turn_off_test_guests();` when done
- [ ] Send 2–3 meals where the Macros estimate and ChatGPT disagreed (photo + both answers), so the estimate can be fixed
- [ ] Accept or change ADR-0016 (Gym local-first sets, rest alerts) and ADR-0017 (activity burns in core)
- [ ] After the migrations reach production: move the Aligner "AI compare" note to Backlog on the hub
- [ ] Test the 17 Dec fixes on the phone, then close their notes on the hub (each has a remark ready): feedback presets and Not fixed yet, Aligner goal line, Gym alerts hint and exercise order
- [ ] Gym rest alerts reach no phone yet: open Gym from its Home Screen icon, Me, Rest alerts, Turn on, Send a test
- [ ] Pick how planks are logged: timed sets (A) or as cardio (B), plan of 17 Dec
- [ ] Say which screen "groups not showing the display name" is on in Gym (the screenshot can't be opened from Claude)
- [ ] Accept or change ADR-0014 (private Ask history)
- [ ] After the next deploy: Ashleigh opens Aligner from its Home Screen icon, Settings, Turn on reminders, then Send a test
- [ ] Give the green light to deploy production when you want the merged apps live; everything merged ships in one deploy (ADR-0009)
- [ ] Add `aligner`, `calendar`, `fitness`, `macros` and `money` to the exposed schemas in Supabase Data API settings
- [ ] After that deploy, try Aligner Tracker (photos from the album too), Calendar (with smart add), Gym (with the AI coach), Macros and Money on both phones
- [ ] Accept or reject ADR-0005 (Gym data model)
- [ ] Install two apps on both phones and sign in on each (remove and re-add any older icons)
- [ ] Delete the Supabase secret key that was pasted into chat, if still active
- [ ] Accept or reject ADR-0006
- [ ] Accept or reject ADR-0007 (memory repositories for tests and mock data)
- [ ] Approve the Settings and Integrations wireframes (then Claude builds them)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
