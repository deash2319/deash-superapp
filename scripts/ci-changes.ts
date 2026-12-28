/**
 * Decides which slow CI jobs a change needs:  node scripts/ci-changes.ts <base> <head> [--main]
 * Prints `scaffold=true|false` and `restore=true|false` for `$GITHUB_OUTPUT`.
 */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export type SlowChecks = { scaffold: boolean; restore: boolean }

// A pattern ending in `/` matches everything under that folder; any other pattern matches one file.
const SHARED = ['.github/workflows/ci.yml', 'package.json', 'pnpm-lock.yaml']

export const SCAFFOLD_PATHS = [
  ...SHARED,
  'scripts/new-app.ts',
  'scripts/new-app.test.ts',
  'templates/',
  'src/apps/registry.ts',
  'src/apps/themes.css',
  'supabase/config.jsonc',
  'tsconfig.json',
  'eslint.config.mjs',
  '.prettierrc.json',
  '.prettierignore',
  'vitest.config.mts',
]

export const RESTORE_PATHS = [
  ...SHARED,
  'scripts/backup.sh',
  'scripts/restore.sh',
  '.github/workflows/backup.yml',
  'supabase/config.jsonc',
]

// On main a new migration also re-proves the restore, so the weekly backup is known to load.
export const RESTORE_PATHS_ON_MAIN = [...RESTORE_PATHS, 'supabase/migrations/']

export const matchesAny = (file: string, patterns: readonly string[]) =>
  patterns.some((pattern) => (pattern.endsWith('/') ? file.startsWith(pattern) : file === pattern))

export const pickSlowChecks = (files: readonly string[], onMain: boolean): SlowChecks => ({
  scaffold: files.some((file) => matchesAny(file, SCAFFOLD_PATHS)),
  restore: files.some((file) => matchesAny(file, onMain ? RESTORE_PATHS_ON_MAIN : RESTORE_PATHS)),
})

/**
 * The environment for a git command that must work on the folder it runs in. Git hooks set
 * `GIT_DIR` and friends, and git follows those before the folder, so it would use the repo
 * being pushed instead.
 */
export const withoutGitEnv = (env: Record<string, string | undefined> = process.env) =>
  Object.fromEntries(
    Object.entries(env).filter(([name]) => !name.startsWith('GIT_')),
  ) as NodeJS.ProcessEnv

// A missing base (first push of a branch, or a force push) can't be compared, so everything runs.
const NO_BASE = /^0*$/

export const changedFiles = (base: string, head: string, cwd = process.cwd()): string[] | null => {
  if (!base || NO_BASE.test(base)) return null
  try {
    const out = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], {
      cwd,
      env: withoutGitEnv(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return out.split('\n').filter(Boolean)
  } catch {
    return null
  }
}

export const formatOutputs = (checks: SlowChecks) =>
  `scaffold=${checks.scaffold}\nrestore=${checks.restore}\n`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base = '', head = 'HEAD', flag] = process.argv.slice(2)
  const files = changedFiles(base, head)
  const checks = files
    ? pickSlowChecks(files, flag === '--main')
    : { scaffold: true, restore: true }
  process.stdout.write(formatOutputs(checks))
}
