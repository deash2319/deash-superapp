import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createFakePhone } from '../../../test/push-phone-fake'
import { checkPush, usePush, usePushStatus, type PushServer } from './use-push.hook'

const okServer = (): PushServer => ({
  save: vi.fn(async () => ({ ok: true as const, value: null })),
  remove: vi.fn(async () => ({ ok: true as const, value: null })),
})

const setup = (
  phone = createFakePhone(),
  server = okServer(),
  publicKey: string | undefined = 'AQID',
) => {
  const browser = () => phone.browser
  const hook = renderHook(() => usePush({ appSlug: 'aligner', publicKey, server, browser }))
  return { ...hook, phone, server }
}

describe('usePush', () => {
  it('says so when the keys are not set up yet', async () => {
    const { result } = setup(undefined, undefined, '')
    await waitFor(() => expect(result.current.status).toBe('not-configured'))
  })

  it('asks iPhone Safari to install first', async () => {
    const { result } = setup(createFakePhone({ hasPush: false, installed: false }))
    await waitFor(() => expect(result.current.status).toBe('needs-install'))
  })

  it('shows blocked when notifications were refused before', async () => {
    const { result } = setup(createFakePhone({ permission: 'denied' }))
    await waitFor(() => expect(result.current.status).toBe('blocked'))
  })

  it('is off on a phone that never subscribed', async () => {
    const { result, server } = setup()
    await waitFor(() => expect(result.current.status).toBe('off'))
    expect(server.save).not.toHaveBeenCalled()
  })

  it('is on, and re-saves the phone, when it is already subscribed', async () => {
    const { result, server } = setup(createFakePhone({ subscribed: true, permission: 'granted' }))
    await waitFor(() => expect(result.current.status).toBe('on'))
    expect(server.save).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: 'https://web.push.apple.com/existing' }),
    )
  })

  it('turns on: asks, subscribes and saves the phone', async () => {
    const { result, server } = setup()
    await waitFor(() => expect(result.current.status).toBe('off'))
    await act(() => result.current.turnOn())
    expect(result.current.status).toBe('on')
    expect(server.save).toHaveBeenCalledWith(
      expect.objectContaining({ appSlug: 'aligner', endpoint: 'https://web.push.apple.com/new' }),
    )
    expect(result.current.busy).toBe(false)
  })

  it('shows blocked when the person says no', async () => {
    const { result } = setup(createFakePhone({ answer: 'denied' }))
    await waitFor(() => expect(result.current.status).toBe('off'))
    await act(() => result.current.turnOn())
    expect(result.current.status).toBe('blocked')
  })

  it('stays off when the question is closed', async () => {
    const { result } = setup(createFakePhone({ answer: 'default' }))
    await waitFor(() => expect(result.current.status).toBe('off'))
    await act(() => result.current.turnOn())
    expect(result.current.status).toBe('off')
    expect(result.current.error).toBeNull()
  })

  it('undoes the subscription when the server cannot save it', async () => {
    const server = okServer()
    vi.mocked(server.save).mockResolvedValue({ ok: false, error: 'invalid-input' })
    const { result, phone } = setup(createFakePhone(), server)
    await waitFor(() => expect(result.current.status).toBe('off'))
    await act(() => result.current.turnOn())
    expect(result.current.status).toBe('off')
    expect(result.current.error).toMatch(/saving it didn't work/)
    expect(phone.state.subscription).toBeNull()
  })

  it('shows an error when the phone throws', async () => {
    const phone = createFakePhone()
    phone.serviceWorker.register.mockRejectedValue(new Error('no'))
    const { result } = setup(phone)
    await waitFor(() => expect(result.current.status).toBe('off'))
    await act(() => result.current.turnOn())
    expect(result.current.error).toBe("That didn't work. Try again.")
  })

  it('turns off: unsubscribes and tells the server', async () => {
    const { result, server } = setup(createFakePhone({ subscribed: true, permission: 'granted' }))
    await waitFor(() => expect(result.current.status).toBe('on'))
    await act(() => result.current.turnOff())
    expect(result.current.status).toBe('off')
    expect(server.remove).toHaveBeenCalledWith('https://web.push.apple.com/existing')
  })
})

describe('checkPush', () => {
  it('finds the subscription when notifications are on, without saving anything', async () => {
    const phone = createFakePhone({ subscribed: true, permission: 'granted' })
    const found = await checkPush(phone.browser, 'fitness', 'AQID')
    expect(found.status).toBe('on')
    expect(found.subscription?.endpoint).toBe('https://web.push.apple.com/existing')
  })

  it('is off with no subscription', async () => {
    expect(await checkPush(createFakePhone().browser, 'fitness', 'AQID')).toEqual({
      status: 'off',
      subscription: null,
    })
  })

  it('is not configured without a public key', async () => {
    expect((await checkPush(createFakePhone().browser, 'fitness', undefined)).status).toBe(
      'not-configured',
    )
  })
})

describe('usePushStatus', () => {
  const statusOf = (phone: ReturnType<typeof createFakePhone>) =>
    renderHook(() => usePushStatus('fitness', { publicKey: 'AQID', browser: () => phone.browser }))

  it('says off on a phone that never signed up for this app', async () => {
    const { result } = statusOf(createFakePhone())
    expect(result.current).toBe('checking')
    await waitFor(() => expect(result.current).toBe('off'))
  })

  it('says on when this phone is signed up', async () => {
    const { result } = statusOf(createFakePhone({ subscribed: true, permission: 'granted' }))
    await waitFor(() => expect(result.current).toBe('on'))
  })

  it('asks iPhone Safari to install first', async () => {
    const { result } = statusOf(createFakePhone({ hasPush: false, installed: false }))
    await waitFor(() => expect(result.current).toBe('needs-install'))
  })
})
