import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getHubContext, getHubGreeting } from './hub-context.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedIn = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => signedIn)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

const repo = vi.hoisted(() => ({ findHubMembers: vi.fn(), findLooks: vi.fn() }))
vi.mock('./hub-context.supabase-repository', () => repo)

vi.mock('next/server', () => ({ connection: async () => {} }))

const client = { name: 'client' }
const members = [
  { id: 'me', name: 'Deon', colour: null, isYou: true },
  { id: 'them', name: 'Ash', colour: '#ffd3ea', isYou: false },
]

beforeEach(() => {
  viewer.getViewer.mockResolvedValue({
    ok: true,
    value: { userId: 'me', householdId: 'h1', client },
  })
  repo.findHubMembers.mockResolvedValue(members)
  repo.findLooks.mockResolvedValue({
    themes: { aligner: 'dark' },
    accents: { money: { mine: 'green' } },
  })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('getHubContext', () => {
  it('returns both members and each app’s saved theme and colours', async () => {
    expect(await getHubContext()).toEqual({
      userId: 'me',
      householdId: 'h1',
      members,
      themes: { aligner: 'dark' },
      accents: { money: { mine: 'green' } },
    })
    expect(repo.findHubMembers).toHaveBeenCalledWith(client, 'me')
    expect(repo.findLooks).toHaveBeenCalledWith(client, 'me')
  })

  it('is null when signed out', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    expect(await getHubContext()).toBeNull()
    expect(repo.findHubMembers).not.toHaveBeenCalled()
  })

  it('is null for someone in no household', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await getHubContext()).toBeNull()
  })

  it('runs the two reads in parallel', async () => {
    const pending: Array<() => void> = []
    const later = <T>(value: T) => new Promise<T>((resolve) => pending.push(() => resolve(value)))
    repo.findHubMembers.mockReturnValue(later(members))
    repo.findLooks.mockReturnValue(later({ themes: {}, accents: {} }))
    const context = getHubContext()
    await vi.waitFor(() => expect(pending).toHaveLength(2))
    pending.forEach((resolve) => resolve())
    expect(await context).toMatchObject({ members })
  })

  it('is null and logs when the members read fails, so the app still opens', async () => {
    repo.findHubMembers.mockRejectedValue(new Error('hub context: read members failed: down'))
    expect(await getHubContext()).toBeNull()
    expect(console.error).toHaveBeenCalled()
  })

  it('keeps the members when only the read of the looks fails', async () => {
    repo.findLooks.mockRejectedValue(new Error('hub context: read looks failed: down'))
    expect(await getHubContext()).toEqual({
      userId: 'me',
      householdId: 'h1',
      members,
      themes: {},
      accents: {},
    })
    expect(console.error).toHaveBeenCalled()
  })

  it('is null and logs when finding the household fails, so the app still opens', async () => {
    viewer.getViewer.mockRejectedValue(new Error('membership read failed'))
    expect(await getHubContext()).toBeNull()
    expect(console.error).toHaveBeenCalled()
  })
})

describe('getHubGreeting', () => {
  it('greets by name from the hub context', async () => {
    expect(await getHubGreeting()).toEqual({ name: 'Deon', partner: 'Ash' })
  })

  it('still greets by name someone in no household', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'no-household' })
    signedIn.getSignedInUserId.mockResolvedValue('me')
    supabase.createClient.mockResolvedValue(client)
    repo.findHubMembers.mockResolvedValue([members[0]])
    expect(await getHubGreeting()).toEqual({ name: 'Deon', partner: null })
  })

  it('has no names when signed out', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    signedIn.getSignedInUserId.mockResolvedValue(null)
    expect(await getHubGreeting()).toEqual({ name: null, partner: null })
  })

  it('has no names when the read fails, so the home screen still loads', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'no-household' })
    signedIn.getSignedInUserId.mockResolvedValue('me')
    supabase.createClient.mockResolvedValue(client)
    repo.findHubMembers.mockRejectedValue(new Error('down'))
    expect(await getHubGreeting()).toEqual({ name: null, partner: null })
  })

  it('still greets by name when finding the household fails', async () => {
    viewer.getViewer.mockRejectedValue(new Error('membership read failed'))
    signedIn.getSignedInUserId.mockResolvedValue('me')
    supabase.createClient.mockResolvedValue(client)
    expect(await getHubGreeting()).toEqual({ name: 'Deon', partner: 'Ash' })
  })
})
