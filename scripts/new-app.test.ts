// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './new-app'

let root: string
const read = (path: string) => readFileSync(join(root, path), 'utf8')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'new-app-'))
  // One real app's folder, so the clash check has something to compare against.
  mkdirSync(join(root, 'src/apps/aligner'), { recursive: true })
  for (const path of [
    'templates',
    'src/apps/registry.ts',
    'src/apps/themes.css',
    'supabase/config.jsonc',
  ]) {
    cpSync(join(process.cwd(), path), join(root, path), { recursive: true })
  }
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('createApp', () => {
  it('writes the app, its routes, database files and registry entry', () => {
    createApp(root, 'demo', 'Demo app', new Date('2030-01-02T03:04:05Z'))

    expect(read('src/apps/demo/demo.manifest.ts')).toContain("name: 'Demo app'")
    expect(read('src/app/(apps)/demo/layout.tsx')).toContain('<AppTheme slug="demo">')
    expect(read('supabase/migrations/20300102030405_demo_init.sql')).toContain(
      'create schema demo;',
    )
    expect(read('src/apps/registry.ts')).toContain('demoManifest')
    expect(read('src/apps/themes.css')).toContain("@import './demo/demo.theme.css';")
    expect(read('supabase/config.jsonc')).toContain('"demo"')
    // Still valid when Prettier has wrapped the schema list with a trailing comma.
    expect(read('supabase/config.jsonc')).not.toMatch(/,\s*,/)
    const written = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
    expect(written.filter((path) => path.includes('__') || path.endsWith('.tmpl'))).toEqual([])
  })

  it.each(['Demo', 'my-app', 'login', 'ali', 'aligners'])('refuses the slug %s', (slug) => {
    expect(() => createApp(root, slug)).toThrow()
  })
})
