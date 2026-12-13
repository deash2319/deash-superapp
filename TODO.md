# TODO — Phase 0

## Claude
- [ ] Our Hub assistant: add Calendar, Money, Macros and Gym as sources once their screens merge
- [ ] Aligner Tracker: feed the screens from Supabase once they are approved (#13)
- [ ] Calendar: read and write Supabase (repositories, server actions, realtime); hub cards (#11)
- [ ] Gym AI coach on the shared Gemini helper (#20)
- [ ] Gym: read and write Supabase once the screens are approved
- [ ] Settings and Integrations screens (after wireframe approval)
- [ ] Feedback: keep notes in `core.feedback` instead of the browser (#24)
- [ ] Money: Supabase wiring once the screens are approved; read PDF statements with the AI helper

## Deon (in this order)
- [ ] Give the green light to deploy production when you want the merged apps live; everything merged ships in one deploy (ADR-0009)
- [ ] Add `aligner`, `calendar`, `fitness`, `macros` and `money` to the exposed schemas in Supabase Data API settings
- [ ] After that deploy, try Aligner Tracker, Calendar, Gym, Macros and Money on both phones
- [ ] Accept or reject ADR-0005 (Gym data model)
- [ ] Install two apps on both phones and sign in on each (remove and re-add any older icons)
- [ ] Delete the Supabase secret key that was pasted into chat, if still active
- [ ] Accept or reject ADR-0006
- [ ] Accept or reject ADR-0007 (memory repositories for tests and mock data)
- [ ] Approve the Settings and Integrations wireframes (then Claude builds them)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
