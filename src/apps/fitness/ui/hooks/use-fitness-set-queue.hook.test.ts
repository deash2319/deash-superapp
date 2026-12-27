import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LiftSet } from '../../domain/fitness-workout.entity'
import type { FitnessContainer } from '../../server/fitness.container'
import { MAX_TRIES, RETRY_MS, SET_QUEUE_KEY, useSetQueue } from './use-fitness-set-queue.hook'

const set = (id: string, workoutId = 'w1'): LiftSet => ({
  id,
  workoutId,
  exerciseId: 'bench',
  setNo: 1,
  weightKg: 60,
  reps: 8,
  doneAt: new Date('2026-12-15T12:00:00Z'),
})

const ok = <T>(value: T) => ({ ok: true as const, value })

const fakeApp = () => {
  const app = {
    logSet: vi.fn<FitnessContainer['logSet']>(async () => ok(set('x'))),
    updateSet: vi.fn<FitnessContainer['updateSet']>(async () => ok(set('x'))),
    deleteSet: vi.fn<FitnessContainer['deleteSet']>(async () => ok(null)),
  }
  return app as typeof app & FitnessContainer
}

const setup = (app = fakeApp()) => {
  const onSaved = vi.fn()
  const onRefused = vi.fn()
  const hook = renderHook(() => useSetQueue(app, { onSaved, onRefused }))
  return { app, onSaved, onRefused, hook }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('useSetQueue', () => {
  it('sends changes in order, then reads the saved data back once', async () => {
    const { app, onSaved, hook } = setup()
    act(() => {
      hook.result.current.push({ kind: 'log', set: set('a') })
      hook.result.current.push({ kind: 'log', set: set('b') })
    })
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(app.logSet.mock.calls.map(([input]) => input?.id)).toEqual(['a', 'b'])
    expect(app.logSet).toHaveBeenCalledWith(expect.objectContaining({ doneAt: set('a').doneAt }))
    expect(onSaved).toHaveBeenCalledOnce()
    expect(localStorage.getItem(SET_QUEUE_KEY)).toBeNull()
  })

  it('keeps changes on the phone while offline and sends them when back', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const app = fakeApp()
    app.logSet.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { hook } = setup(app)
    act(() => hook.result.current.push({ kind: 'log', set: set('a') }))
    await waitFor(() => expect(hook.result.current.trouble).toBe('offline'))
    expect(hook.result.current.queue).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(SET_QUEUE_KEY)!)).toHaveLength(1)
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(hook.result.current.trouble).toBeNull()
  })

  it('tries again as soon as the phone is back online', async () => {
    const app = fakeApp()
    app.deleteSet.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { hook } = setup(app)
    act(() => hook.result.current.push({ kind: 'delete', id: 's1' }))
    await waitFor(() => expect(hook.result.current.trouble).toBe('offline'))
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
  })

  it('says whether everything is saved, or not while offline', async () => {
    const app = fakeApp()
    app.logSet.mockRejectedValue(new TypeError('Failed to fetch'))
    const { hook } = setup(app)
    await expect(hook.result.current.whenSaved()).resolves.toBeNull()
    act(() => hook.result.current.push({ kind: 'log', set: set('a') }))
    await waitFor(() => expect(hook.result.current.trouble).toBe('offline'))
    // Started in a plain act: an async act would hold back the retry it is waiting for.
    let left: string | null = null
    act(() => {
      void hook.result.current.whenSaved().then((why) => (left = why))
    })
    await waitFor(() => expect(left).toBe('offline'))
  })

  it('drops a change the database refuses for good, and says so', async () => {
    const app = fakeApp()
    app.logSet.mockResolvedValueOnce({ ok: false, error: 'no-open-workout' })
    const { hook, onRefused } = setup(app)
    act(() => hook.result.current.push({ kind: 'log', set: set('a') }))
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(onRefused).toHaveBeenCalledWith('no-open-workout')
  })

  it('treats a change to a set already gone as done', async () => {
    const app = fakeApp()
    app.updateSet.mockResolvedValueOnce({ ok: false, error: 'not-found' })
    const { hook, onRefused } = setup(app)
    act(() => hook.result.current.push({ kind: 'update', id: 'gone', weightKg: 1, reps: 1 }))
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(onRefused).not.toHaveBeenCalled()
  })

  it('picks up changes left on the phone last time', async () => {
    localStorage.setItem(SET_QUEUE_KEY, JSON.stringify([{ kind: 'log', set: set('left') }]))
    const { app, hook } = setup()
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(app.logSet).toHaveBeenCalledWith(expect.objectContaining({ id: 'left' }))
  })

  it('never changes the set being sent: a change to it waits its turn', async () => {
    const app = fakeApp()
    let finish: (value: Awaited<ReturnType<FitnessContainer['logSet']>>) => void = () => {}
    app.logSet.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
    const { hook } = setup(app)
    act(() => hook.result.current.push({ kind: 'log', set: set('a') }))
    act(() => hook.result.current.push({ kind: 'update', id: 'a', weightKg: 70, reps: 5 }))
    expect(hook.result.current.queue).toHaveLength(2)
    await act(async () => finish(ok(set('a'))))
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(app.updateSet).toHaveBeenCalledWith({ kind: 'update', id: 'a', weightKg: 70, reps: 5 })
  })

  it('forgets the waiting sets of a discarded workout', async () => {
    const app = fakeApp()
    app.logSet.mockRejectedValue(new TypeError('Failed to fetch'))
    const { hook } = setup(app)
    act(() => {
      hook.result.current.push({ kind: 'log', set: set('a', 'w1') })
      hook.result.current.push({ kind: 'log', set: set('b', 'w2') })
    })
    await waitFor(() => expect(hook.result.current.trouble).toBe('offline'))
    act(() => hook.result.current.dropWorkout('w2'))
    expect(
      hook.result.current.queue.map((change) => change.kind === 'log' && change.set.id),
    ).toEqual(['a'])
  })

  it('keeps a set while signed out, and sends it once signed in again', async () => {
    const app = fakeApp()
    app.logSet.mockResolvedValueOnce({ ok: false, error: 'signed-out' })
    const { hook, onRefused } = setup(app)
    act(() => hook.result.current.push({ kind: 'log', set: set('a') }))
    await waitFor(() => expect(hook.result.current.trouble).toBe('signed-out'))
    expect(hook.result.current.queue).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(SET_QUEUE_KEY)!)).toHaveLength(1)
    expect(onRefused).not.toHaveBeenCalled()
    // Back from signing in, in another tab or the app switcher.
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
    expect(hook.result.current.trouble).toBeNull()
  })

  it('lets the other sets go when the server keeps failing on one, and keeps that one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const app = fakeApp()
    const saved: string[] = []
    app.logSet.mockImplementation(async (input) => {
      if (input.id === 'bad') throw new Error('server error')
      saved.push(input.id!)
      return ok(set('x'))
    })
    const { hook, onSaved } = setup(app)
    act(() => {
      hook.result.current.push({ kind: 'log', set: set('bad') })
      hook.result.current.push({ kind: 'log', set: set('b') })
      hook.result.current.push({ kind: 'log', set: set('c') })
    })
    // At first it waits, as the server may only be down for a moment.
    await waitFor(() => expect(hook.result.current.trouble).toBe('offline'))
    expect(saved).toEqual([])
    for (let tries = 1; tries < MAX_TRIES; tries += 1) {
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    }
    await waitFor(() => expect(hook.result.current.trouble).toBe('refused'))
    expect(saved).toEqual(['b', 'c'])
    expect(hook.result.current.queue).toEqual([{ kind: 'log', set: set('bad') }])
    // Those saved are read back, though the queue is not empty.
    expect(onSaved).toHaveBeenCalled()
    // It is not sent over and over by itself.
    const tries = app.logSet.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS * 5))
    expect(app.logSet).toHaveBeenCalledTimes(tries)
    // Deleting the set clears it.
    act(() => hook.result.current.push({ kind: 'delete', id: 'bad' }))
    await waitFor(() => expect(hook.result.current.queue).toEqual([]))
  })
})
