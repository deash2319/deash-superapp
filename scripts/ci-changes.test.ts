// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  changedFiles,
  formatOutputs,
  matchesAny,
  pickSlowChecks,
  withoutGitEnv,
} from './ci-changes'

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

describe('withoutGitEnv', () => {
  it('drops the GIT_ variables and keeps the rest', () => {
    const env = { PATH: '/bin', GIT_DIR: '/repo/.git', GIT_INDEX_FILE: 'index', DIGIT_X: '1' }
    expect(withoutGitEnv(env)).toEqual({ PATH: '/bin', DIGIT_X: '1' })
  })
})

describe('changedFiles', () => {
  let root: string
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', args, { cwd, env: withoutGitEnv(), encoding: 'utf8' }).trim()

  const commitFile = (repo: string, file: string) => {
    writeFileSync(join(repo, file), file)
    git(repo, 'add', '.')
    git(repo, 'commit', '-qm', file)
    return git(repo, 'rev-parse', 'HEAD')
  }

  const makeRepo = (name: string) => {
    const repo = join(root, name)
    mkdirSync(repo)
    git(repo, 'init', '-q')
    git(repo, 'config', 'user.email', 'ci@test.local')
    git(repo, 'config', 'user.name', 'CI')
    return repo
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'ci-changes-'))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(root, { recursive: true, force: true })
  })

  it('returns null when there is no base to compare with', () => {
    expect(changedFiles('', 'HEAD')).toBeNull()
    expect(changedFiles('0000000000000000000000000000000000000000', 'HEAD')).toBeNull()
  })

  it('lists the files changed between two commits', () => {
    const repo = makeRepo('repo')
    const base = commitFile(repo, 'a.txt')
    commitFile(repo, 'b.txt')
    expect(changedFiles(base, 'HEAD', repo)).toEqual(['b.txt'])
    expect(changedFiles('not-a-commit', 'HEAD', repo)).toBeNull()
  })

  // A push from a second worktree runs the tests with GIT_DIR set to the real repo. This test
  // once committed there: two junk commits, the second deleting every file.
  it('never touches the repo a git hook points at', () => {
    const pushed = makeRepo('pushed')
    const head = commitFile(pushed, 'real.txt')
    const config = readFileSync(join(pushed, '.git/config'), 'utf8')
    vi.stubEnv('GIT_DIR', join(pushed, '.git'))

    const repo = makeRepo('repo')
    const base = commitFile(repo, 'a.txt')
    commitFile(repo, 'b.txt')
    expect(changedFiles(base, 'HEAD', repo)).toEqual(['b.txt'])

    expect(git(pushed, 'rev-parse', 'HEAD')).toBe(head)
    expect(readFileSync(join(pushed, '.git/config'), 'utf8')).toBe(config)
  })
})
