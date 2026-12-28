import { afterEach, expect, it, vi } from 'vitest'
import { createAnonClient } from './anon'

vi.mock('server-only', () => ({}))
afterEach(() => vi.unstubAllEnvs())

it('is null without Supabase settings', () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
  expect(createAnonClient()).toBeNull()
})

it('makes a client without a session when configured', () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable')
  expect(createAnonClient()).not.toBeNull()
})
