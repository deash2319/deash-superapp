# TODO — Phase 0

## Claude
- [ ] Our Hub assistant: add Calendar, Money, Macros and Gym as sources once their screens merge
- [ ] Our Hub assistant: tell the AI who is asking and label each read by person, with each app's scope (household for Calendar, Aligner, Fitness, Macros, Wedding; own plus Split for Money)
- [ ] Our Hub assistant: record the model and token counts on each run once `src/integrations/ai` reports them (ADR-0014)
- [ ] Calendar: run the old deashcal import (dry run first), then turn on summaries in Calendar Settings on both phones after the next deploy
- [ ] Calendar: read and write Supabase (repositories, server actions, realtime); hub cards (#11)
- [ ] Settings and Integrations screens (after wireframe approval)
- [ ] Money: read PDF statements with the AI helper
- [ ] Light and dark: move Calendar, Fitness, Macros, Money and Wedding Planner to `light-dark()` pairs and add `<ThemeEntry />` to their Settings (ADR-0012)

## Deon (in this order)
- [ ] Accept or change ADR-0014 (private Ask history)
- [ ] After the next deploy: Ashleigh opens Aligner from its Home Screen icon, Settings, Turn on reminders, then Send a test
- [ ] Give the green light to deploy production when you want the merged apps live; everything merged ships in one deploy (ADR-0009)
- [ ] Add `aligner`, `calendar`, `fitness`, `macros` and `money` to the exposed schemas in Supabase Data API settings
- [ ] After that deploy, try Aligner Tracker, Calendar (with smart add), Gym (with the AI coach), Macros and Money on both phones
- [ ] Accept or reject ADR-0005 (Gym data model)
- [ ] Install two apps on both phones and sign in on each (remove and re-add any older icons)
- [ ] Delete the Supabase secret key that was pasted into chat, if still active
- [ ] Accept or reject ADR-0006
- [ ] Accept or reject ADR-0012 (light or dark per person per app)
- [ ] Accept or reject ADR-0007 (memory repositories for tests and mock data)
- [ ] Approve the Settings and Integrations wireframes (then Claude builds them)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
