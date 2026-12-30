import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRefreshOnReturn } from './use-refresh-on-return.hook'

let visibility: DocumentVisibilityState = 'visible'
let isOnline = true

beforeEach(() => {
  visibility = 'visible'
  isOnline = true
  vi.useFakeTimers()
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => isOnline)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Lets time pass, and every answer that is ready come in. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

const comeBack = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

const fire = (event: Event) => act(async () => void window.dispatchEvent(event))

const pageShow = (persisted: boolean) => Object.assign(new Event('pageshow'), { persisted })

/** A promise the test settles by hand. */
const later = <T>() => {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason: Error) => void = () => undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

const setUp = (everyMs?: number) => {
  const read = vi.fn<() => Promise<string | null>>(async () => 'latest')
  const show = vi.fn<(value: string) => void>()
  const hook = renderHook(() => useRefreshOnReturn({ read, show, everyMs }))
  return { read, show, hook }
}

describe('when it reads again', () => {
  it('reads when the page is shown again, and shows the answer', async () => {
    const { read, show } = setUp()
    await wait(20_000)
    expect(read).not.toHaveBeenCalled()
    await comeBack()
    expect(read).toHaveBeenCalledOnce()
    expect(show).toHaveBeenCalledExactlyOnceWith('latest')
  })

  it('reads when the connection is back, and when the browser brings the page back whole', async () => {
    const { read } = setUp()
    await wait(20_000)
    await fire(new Event('online'))
    expect(read).toHaveBeenCalledTimes(1)
    await wait(20_000)
    await fire(pageShow(true))
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('does not read on a normal page load, which brings its own data', async () => {
    const { read } = setUp()
    await wait(20_000)
    await fire(pageShow(false))
    expect(read).not.toHaveBeenCalled()
  })

  it('leaves at least 15 seconds between reads, the first load included', async () => {
    const { read } = setUp()
    await wait(14_000)
    await comeBack()
    expect(read).not.toHaveBeenCalled()
    await wait(1_000)
    await comeBack()
    await comeBack()
    expect(read).toHaveBeenCalledOnce()
    await wait(14_999)
    await comeBack()
    expect(read).toHaveBeenCalledOnce()
    await wait(1)
    await comeBack()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('reads every so often while the page is shown, and never while it is hidden', async () => {
    const { read } = setUp(180_000)
    await wait(180_000)
    expect(read).toHaveBeenCalledOnce()
    visibility = 'hidden'
    await comeBack()
    await fire(new Event('online'))
    await wait(600_000)
    expect(read).toHaveBeenCalledOnce()
  })

  it('reads only on return when no time is given', async () => {
    const { read } = setUp()
    await wait(600_000)
    expect(read).not.toHaveBeenCalled()
  })

  it('waits for the connection instead of using up its turn offline', async () => {
    const { read } = setUp()
    await wait(20_000)
    isOnline = false
    await comeBack()
    expect(read).not.toHaveBeenCalled()
    isOnline = true
    await fire(new Event('online'))
    expect(read).toHaveBeenCalledOnce()
  })

  it('stops when the screen goes', async () => {
    const { read, hook } = setUp(180_000)
    hook.unmount()
    await wait(180_000)
    await comeBack()
    await fire(new Event('online'))
    expect(read).not.toHaveBeenCalled()
  })
})

describe('what it does with the answer', () => {
  it('drops an answer that started before a change', async () => {
    const { read, show, hook } = setUp()
    const answer = later<string>()
    read.mockReturnValueOnce(answer.promise)
    await wait(20_000)
    await comeBack()
    await act(() => hook.result.current.track(async () => 'saved'))
    await act(async () => answer.resolve('from before'))
    expect(show).not.toHaveBeenCalled()
  })

  it('does not read while a save is running, and gives the save’s own answer back', async () => {
    const { read, hook } = setUp()
    const save = later<string>()
    await wait(20_000)
    let saved: Promise<string> | undefined
    act(() => {
      saved = hook.result.current.track(() => save.promise)
    })
    await comeBack()
    expect(read).not.toHaveBeenCalled()
    await act(async () => save.resolve('kept'))
    await expect(saved).resolves.toBe('kept')
    await comeBack()
    expect(read).toHaveBeenCalledOnce()
  })

  it('keeps reading after a save that failed', async () => {
    const { read, hook } = setUp()
    await wait(20_000)
    await act(async () => {
      await expect(
        hook.result.current.track(() => Promise.reject(new Error('no'))),
      ).rejects.toThrow('no')
    })
    await comeBack()
    expect(read).toHaveBeenCalledOnce()
  })

  it('shows nothing when a read fails or has nothing to give', async () => {
    const { read, show } = setUp()
    read.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(null)
    await wait(20_000)
    await comeBack()
    await wait(20_000)
    await comeBack()
    expect(read).toHaveBeenCalledTimes(2)
    expect(show).not.toHaveBeenCalled()
  })

  it('drops a slow answer once a later read has been asked for', async () => {
    const { read, show } = setUp()
    const slow = later<string>()
    read.mockReturnValueOnce(slow.promise)
    await wait(20_000)
    await comeBack()
    await wait(20_000)
    await comeBack()
    await act(async () => slow.resolve('old'))
    expect(show).toHaveBeenCalledExactlyOnceWith('latest')
  })
})

describe('readAgain, after a save that was not kept', () => {
  it('reads at once, whatever the time since the last read', async () => {
    const { show, hook } = setUp()
    await act(async () => expect(await hook.result.current.readAgain()).toBe(true))
    expect(show).toHaveBeenCalledExactlyOnceWith('latest')
  })

  it('says so when the latest could not be read', async () => {
    const { read, show, hook } = setUp()
    read.mockRejectedValueOnce(new Error('offline'))
    await act(async () => expect(await hook.result.current.readAgain()).toBe(false))
    expect(show).not.toHaveBeenCalled()
  })

  it('waits for a save that is still running', async () => {
    const { read, show, hook } = setUp()
    const save = later<string>()
    act(() => void hook.result.current.track(() => save.promise))
    await act(async () => void hook.result.current.readAgain())
    expect(read).not.toHaveBeenCalled()
    await act(async () => save.resolve('kept'))
    expect(show).toHaveBeenCalledExactlyOnceWith('latest')
  })

  it('reads once more when something changed before the answer came', async () => {
    const { read, show, hook } = setUp()
    const answer = later<string>()
    read.mockReturnValueOnce(answer.promise)
    await act(async () => void hook.result.current.readAgain())
    await act(() => hook.result.current.track(async () => 'saved'))
    await act(async () => answer.resolve('from before'))
    expect(show).toHaveBeenCalledExactlyOnceWith('latest')
  })
})
