// @vitest-environment node
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const SOURCE = readFileSync(new URL('../../../public/push-sw.js', import.meta.url), 'utf8')
const ORIGIN = 'https://superapp.example'

type Handler = (event: Record<string, unknown>) => void

/** Runs the worker file against a stand-in `self`, as a phone would load it. */
const loadWorker = (windows: { url: string }[] = []) => {
  const handlers = new Map<string, Handler>()
  const waits: Promise<unknown>[] = []
  const client = {
    url: `${ORIGIN}/aligner/settings`,
    focus: vi.fn(async () => client),
    navigate: vi.fn(async () => client),
  }
  const self = {
    location: { origin: ORIGIN },
    registration: {
      scope: `${ORIGIN}/aligner`,
      showNotification: vi.fn<(title: string, options: unknown) => Promise<void>>(async () => {}),
    },
    clients: {
      claim: vi.fn(async () => {}),
      matchAll: vi.fn(async () => windows.map((window) => ({ ...client, ...window }))),
      openWindow: vi.fn(async () => null),
    },
    skipWaiting: vi.fn(),
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
  }
  runInNewContext(SOURCE, { self, URL })
  const fire = async (type: string, event: Record<string, unknown>) => {
    handlers.get(type)?.({
      ...event,
      waitUntil: (promise: Promise<unknown>) => waits.push(promise),
    })
    await Promise.all(waits)
  }
  return { self, fire, client }
}

const pushOf = (body: unknown) => ({ data: { json: () => body } })

describe('push service worker', () => {
  it('takes over at once when installed', async () => {
    const { self, fire } = loadWorker()
    await fire('install', {})
    await fire('activate', {})
    expect(self.skipWaiting).toHaveBeenCalled()
    expect(self.clients.claim).toHaveBeenCalled()
  })

  it('shows the message with its tag and where it opens', async () => {
    const { self, fire } = loadWorker()
    await fire(
      'push',
      pushOf({
        title: 'Aligners out 30 min',
        body: 'Pop them back in.',
        url: '/aligner',
        tag: 'b1',
      }),
    )
    expect(self.registration.showNotification).toHaveBeenCalledWith('Aligners out 30 min', {
      body: 'Pop them back in.',
      tag: 'b1',
      data: { url: `${ORIGIN}/aligner` },
    })
  })

  it('still shows something when the message cannot be read', async () => {
    const { self, fire } = loadWorker()
    await fire('push', { data: { json: () => JSON.parse('{') } })
    await fire('push', { data: null })
    expect(self.registration.showNotification).toHaveBeenNthCalledWith(1, 'Reminder', {
      body: '',
      tag: undefined,
      data: { url: `${ORIGIN}/aligner` },
    })
    expect(self.registration.showNotification).toHaveBeenCalledTimes(2)
  })

  it('never links outside the site', async () => {
    const { self, fire } = loadWorker()
    await fire('push', pushOf({ title: 'x', body: '', url: 'https://evil.example/' }))
    await fire('push', pushOf({ title: 'x', body: '', url: '//evil.example/' }))
    for (const call of vi.mocked(self.registration.showNotification).mock.calls) {
      expect(call[1]).toMatchObject({ data: { url: `${ORIGIN}/aligner` } })
    }
  })

  it('opens the app when tapped and nothing is open', async () => {
    const { self, fire } = loadWorker()
    const close = vi.fn()
    await fire('notificationclick', { notification: { close, data: { url: `${ORIGIN}/aligner` } } })
    expect(close).toHaveBeenCalled()
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/aligner`)
  })

  it('brings an open app forward and takes it to the page', async () => {
    const { self, fire, client } = loadWorker([{ url: `${ORIGIN}/aligner/progress` }])
    await fire('notificationclick', {
      notification: { close: vi.fn(), data: { url: `${ORIGIN}/aligner` } },
    })
    expect(client.focus).toHaveBeenCalled()
    expect(client.navigate).toHaveBeenCalledWith(`${ORIGIN}/aligner`)
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })
})
