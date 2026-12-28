// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { changedFiles, formatOutputs, matchesAny, pickSlowChecks } from './ci-changes'

describe('matchesAny', () => {
  it('matches a folder pattern by prefix and a file pattern exactly', () => {
    expect(matchesAny('templates/app/index.ts.tmpl', ['templates/'])).toBe(true)
    expect(matchesAny('scripts/backup.sh', ['scripts/backup.sh'])).toBe(true)
    expect(matchesAny('scripts/backup.sh.bak', ['scripts/backup.sh'])).toBe(false)
    expect(matchesAny('src/templates/x.ts', ['templates/'])).toBe(false)
  })
})

describe('pickSlowChecks', () => {
  it('skips both checks for an app-only change', () => {
    expect(pickSlowChecks(['src/apps/money/money.mocks.ts', 'PROGRESS.md'], false)).toEqual({
      scaffold: false,
      restore: false,
    })
  })

  it('runs the scaffold check when the app template changes', () => {
    expect(pickSlowChecks(['templates/app/README.md.tmpl'], false)).toEqual({
      scaffold: true,
      restore: false,
    })
  })

  it('runs the restore check when the backup script changes', () => {
    expect(pickSlowChecks(['scripts/restore.sh'], false)).toEqual({
      scaffold: false,
      restore: true,
    })
  })

  it('runs both when the CI workflow or dependencies change', () => {
    expect(pickSlowChecks(['.github/workflows/ci.yml'], false)).toEqual({
      scaffold: true,
      restore: true,
    })
    expect(pickSlowChecks(['pnpm-lock.yaml'], false)).toEqual({ scaffold: true, restore: true })
  })

  it('runs the restore check for a migration only on main', () => {
    const files = ['supabase/migrations/20261213000000_money_pots.sql']
    expect(pickSlowChecks(files, false).restore).toBe(false)
    expect(pickSlowChecks(files, true).restore).toBe(true)
  })
})

describe('formatOutputs', () => {
  it('writes one GitHub output line per check', () => {
    expect(formatOutputs({ scaffold: true, restore: false })).toBe('scaffold=true\nrestore=false\n')
  })
})

describe('changedFiles', () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

  it('returns null when there is no base to compare with', () => {
    expect(changedFiles('', 'HEAD')).toBeNull()
    expect(changedFiles('0000000000000000000000000000000000000000', 'HEAD')).toBeNull()
  })

  it('lists the files changed between two commits', () => {
    const repo = mkdtempSync(join(tmpdir(), 'ci-changes-'))
    try {
      git(repo, 'init', '-q')
      git(repo, 'config', 'user.email', 'ci@test.local')
      git(repo, 'config', 'user.name', 'CI')
      writeFileSync(join(repo, 'a.txt'), 'a')
      git(repo, 'add', '.')
      git(repo, 'commit', '-qm', 'first')
      const base = git(repo, 'rev-parse', 'HEAD')
      writeFileSync(join(repo, 'b.txt'), 'b')
      git(repo, 'add', '.')
      git(repo, 'commit', '-qm', 'second')
      expect(changedFiles(base, 'HEAD', repo)).toEqual(['b.txt'])
      expect(changedFiles('not-a-commit', 'HEAD', repo)).toBeNull()
    } finally {
      rmSync(repo, { recursive: true, force: true })
    }
  })
})
