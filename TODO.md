# TODO — Phase 0

## Claude
- [ ] Settings and Integrations screens (after wireframe approval)

## Deon (in this order)
- [ ] Review and merge PRs #1 to #8, lowest number first; accept ADR-0006
- [ ] Restore the Supabase project; turn off public signups; expose the `core` schema
- [ ] Set up custom SMTP and the code email template (`supabase/README.md`)
- [ ] Add the Vercel and GitHub secrets (`supabase/README.md`), then run "Migrate database"
- [ ] Run `pnpm seed:household` for the two accounts
- [ ] Install two apps on both phones and sign in on each
- [ ] Approve the shell wireframe (then Claude builds Settings and Integrations)
- [ ] Choose a look (palette and font)
- [ ] Decide where backups live (default: encrypted GitHub artifacts, 90 days)
- [ ] Restore one real backup into an empty database
- [ ] Export the Telegram group (JSON + photos) and store the zip
- [ ] Optional: allow `ui.shadcn.com` and `fonts.googleapis.com` for the Claude workspace
