# TODO — Phase 0

## Claude
- [ ] Our Hub assistant: add Calendar, Money, Macros and Gym as sources once their screens merge
- [ ] Aligner Tracker: feed the screens from Supabase once they are approved (#13)
- [ ] Calendar: read and write Supabase (repositories, server actions, realtime); hub cards (#11)
- [ ] Gym: read and write Supabase once the screens are approved
- [ ] Settings and Integrations screens (after wireframe approval)
- [ ] Feedback: keep notes in `core.feedback` instead of the browser (#24)
- [ ] Macros: screens on sample data and the AI estimate (after the schema PR)
- [ ] Money: Supabase wiring once the screens are approved; read receipt photos and PDF statements with the AI helper

## Deon (in this order)
- [ ] Add `aligner` to the exposed schemas in Supabase Data API settings
- [ ] Try the Aligner Tracker screens on the Vercel production site, on both phones
- [ ] Review the calendar schema PR; after merging, add `calendar` to the exposed schemas in Supabase Data API settings
- [ ] Try the calendar screens on the Vercel preview, on both phones
- [ ] Review the Gym schema PR; after merging, add `fitness` to the exposed schemas in Supabase Data API settings
- [ ] Accept or reject ADR-0005 (Gym data model)
- [ ] Try the Gym screens and the AI coach (Plan, Form tips, Estimate with the coach) on the Vercel preview, on your phone
- [ ] Review the Macros schema PR; after merging, add `macros` to the exposed schemas in Supabase Data API settings
- [ ] Review and merge the Our Hub home screen PR
- [ ] Install two apps on both phones and sign in on each (remove and re-add any older icons)
- [ ] Delete the Supabase secret key that was pasted into chat, if still active
- [ ] Accept or reject ADR-0006
- [ ] Accept or reject ADR-0007 (memory repositories for tests and mock data)
- [ ] Accept or reject ADR-0008 (private rows, for Money's Mine)
- [ ] After the Money schema merges, add `money` to the exposed schemas in Supabase Data API settings
- [ ] Approve the Settings and Integrations wireframes (then Claude builds them)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
