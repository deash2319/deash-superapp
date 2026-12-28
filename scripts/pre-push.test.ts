// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const HOOK = join(process.cwd(), '.githooks/pre-push')

describe('pre-push hook', () => {
  let root: string
  let log: string

  // A stand-in `pnpm` that notes each command and the repo variables it was given.
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'pre-push-'))
    log = join(root, 'log')
    const pnpm = join(root, 'pnpm')
    writeFileSync(pnpm, '#!/bin/sh\necho "$1 [$GIT_DIR$GIT_WORK_TREE$GIT_INDEX_FILE]" >> "$LOG"\n')
    chmodSync(pnpm, 0o755)
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('runs every check without the repo variables git gives a hook', () => {
    execFileSync('sh', [HOOK], {
      env: {
        ...process.env,
        PATH: `${root}${delimiter}${process.env.PATH}`,
        LOG: log,
        GIT_DIR: join(root, 'real.git'),
        GIT_WORK_TREE: root,
        GIT_INDEX_FILE: join(root, 'index'),
      },
      stdio: 'ignore',
    })
    expect(readFileSync(log, 'utf8').trim().split('\n')).toEqual([
      'typecheck []',
      'lint []',
      'format:check []',
      'test []',
    ])
  })
})
