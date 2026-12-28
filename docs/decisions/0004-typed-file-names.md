# ADR-0004: File names show the app and the file type
Date: 2026-12-12 · Status: accepted

Context: With many apps, files such as `actions.ts` repeat in every app and editor tabs do not show what a file is.

Options:
- A) Slug prefix only (ADR-0001); the folder shows the kind of file.
- B) Slug prefix plus a type suffix, and the slug on one-per-app files too.

Decision: B.
- `<slug>-<name>.<type>.ts(x)`, type: `entity`, `use-case`, `repository`, `supabase-repository`, `screen`, `component`, `widget` (added by ADR-0025).
- Hooks: `use-<slug>-<name>.hook.ts`.
- One per app: `<slug>.actions.ts`, `.queries.ts`, `.container.ts`, `.ports.ts`, `.mappers.ts`, `.constants.ts`, `.manifest.ts`, `.theme.css`.
- Unchanged: `index.ts`, `README.md`, Next.js route files, shared files in `src/lib` and `src/integrations`.

Consequences: Any file is identifiable from its name. Names are longer. The app template and lint rules must follow this pattern.
