# ADR-0009: Production deploys only on Deon's green light
Date: 2026-12-13 · Status: accepted (Deon, 2026-12-13)

Context: Vercel built a preview for every push to every PR branch and a production deploy for every merge to `main`. On 2026-12-12, with several apps being built in parallel, that passed the Hobby plan's limit of 100 deployments a day, and Vercel refused every build for 24 hours, production included. Each merge also changed the live app on its own, so the live site moved several times a day.

Options:
- A) Keep automatic builds and merge less often. Slows every app down and still burns builds on PR pushes.
- B) Build only `main` automatically. Fewer builds, but every merge still goes live on its own.
- C) Turn automatic git builds off and deploy production by hand when Deon says so.

Decision: C, in Deon's words: "merges can be plenty but deployment should always be asked, or when i give the green."
- Vercel's Ignored Build Step is set to `exit 0`, so no push or merge starts a build. The Vercel status on a PR shows as skipped or failed; that is expected and does not block a merge.
- PRs merge to `main` whenever their CI checks pass (typecheck, lint, format, unit, build, database, e2e, scaffold, restore). CI is the gate, not a preview.
- A production deploy happens only after Deon gives the green light, and it ships everything merged since the last deploy in one go.
- Migrations still apply to Supabase on merge (`migrate.yml`); they are additive first, so the live app keeps working until the next deploy.

Consequences: There are no Vercel previews to review on a phone; changes are checked through CI and, when needed, by deploying on request. The Playwright smoke against previews does not run. The live site can lag `main` by many merges, so the TODO list says what is waiting to be deployed. To undo this, remove the Ignored Build Step in Vercel's Git settings.
