import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryGuestPageRepository } from '../application/wedding-guest-page.memory-repository'
import { createGuestPageMocks } from '../infrastructure/wedding.mocks'
import { answerRsvp, enterCode, leave, requestSong, withdrawSong } from './wedding-guest.actions'
import { openGuestPages } from './wedding-guest.container'
import { loadGuestPage } from './wedding-guest.queries'

const jar = vi.hoisted(() => ({
  values: new Map<string, string>(),
  set: vi.fn(),
  delete: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      jar.values.has(name) ? { name, value: jar.values.get(name) } : undefined,
    set: (name: string, value: string, options: unknown) => {
      jar.values.set(name, value)
      jar.set(name, value, options)
    },
    delete: (options: { name: string }) => {
      jar.values.delete(options.name)
      jar.delete(options)
    },
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }),
}))
vi.mock('./wedding-guest.container', () => ({ openGuestPages: vi.fn() }))

const form = (code: string) => {
  const data = new FormData()
  data.set('code', code)
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  jar.values.clear()
  const pages = createMemoryGuestPageRepository(createGuestPageMocks(new Date(2026, 11, 20)), {
    now: () => new Date(2026, 11, 20, 12),
    today: () => '2026-12-20',
  })
  vi.mocked(openGuestPages).mockReturnValue(pages)
})

describe('guest page actions', () => {
  it('enterCode sets the wedding_guest cookie with path /rsvp, httpOnly, 180 days', async () => {
    expect(await enterCode(form(' testfamily1 '))).toEqual({ ok: true, value: undefined })
    expect(jar.set).toHaveBeenCalledWith('wedding_guest', expect.any(String), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/rsvp',
      maxAge: 15_552_000,
    })
  })

  it('enterCode with a wrong code returns wrong-code and sets no cookie', async () => {
    expect(await enterCode(form('Nope1234'))).toEqual({ ok: false, error: 'wrong-code' })
    expect(await enterCode(form('  '))).toEqual({ ok: false, error: 'wrong-code' })
    expect(jar.set).not.toHaveBeenCalled()
  })

  it('loadGuestPage with no cookie returns null', async () => {
    expect(await loadGuestPage()).toBeNull()
  })

  it('answers, requests songs and leaves with the cookie’s session', async () => {
    expect(await answerRsvp('test-guest-1', 'church', 'yes', null)).toEqual({
      ok: false,
      error: 'signed-out',
    })
    await enterCode(form('TestFamily1'))
    const page = await loadGuestPage()
    const may = page?.group[1]
    if (!may) throw new Error('no group')
    expect(await answerRsvp(may.id, 'church', 'maybe', '2027-06-01')).toEqual({
      ok: true,
      value: undefined,
    })
    expect(await answerRsvp(may.id, 'church', 'waiting' as never, null)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await answerRsvp(may.id, 'party' as never, 'yes', null)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    const song = await requestSong({ url: null, title: 'Dancing Queen', artist: 'ABBA' })
    if (!song.ok) throw new Error('no song')
    expect(await withdrawSong(song.value)).toEqual({ ok: true, value: undefined })
    await leave()
    expect(jar.delete).toHaveBeenCalledWith({ name: 'wedding_guest', path: '/rsvp' })
    expect(await loadGuestPage()).toBeNull()
  })
})
