import 'server-only'
import { createAnonClient } from '@/lib/supabase/anon'
import { createMemoryGuestPageRepository } from '../application/wedding-guest-page.memory-repository'
import type { GuestPageRepository } from '../application/wedding-guest-page.repository'
import { createSupabaseGuestPageRepository } from '../infrastructure/wedding-guest-page.supabase-repository'
import { createGuestPageMocks } from '../infrastructure/wedding.mocks'

let memory: GuestPageRepository | null = null

/**
 * The guest page's repository: on Supabase with the publishable key and no session, so only the
 * `wedding_public` functions are reachable (ADR-0018); without Supabase, sample guests in memory
 * that live as long as the server does.
 */
export const openGuestPages = (): GuestPageRepository => {
  const client = createAnonClient()
  if (client) return createSupabaseGuestPageRepository(client)
  memory ??= createMemoryGuestPageRepository(createGuestPageMocks(new Date()))
  return memory
}
