import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getFeedbackStore,
  liveFeedback,
  startSampleFeedback,
  useFeedback,
} from './use-feedback.hook'

// The server actions stand in for the database; nothing here reaches it.
const actions = vi.hoisted(() => ({
  listNotes: vi.fn(),
  addNote: vi.fn(),
  setStatus: vi.fn(),
  edit: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
  importNotes: vi.fn(),
}))
vi.mock('./feedback.actions', () => actions)

beforeEach(async () => {
  await startSampleFeedback('empty').ready()
})

describe('useFeedback', () => {
  it('shares one store across the page', () => {
    expect(getFeedbackStore()).toBe(getFeedbackStore())
  })

  it("keeps each app's notes in its own store, apart from the hub's", async () => {
    expect(getFeedbackStore('aligner')).toBe(getFeedbackStore('aligner'))
    expect(getFeedbackStore('aligner')).not.toBe(getFeedbackStore())

    await getFeedbackStore().add({
      appSlug: 'calendar',
      screen: null,
      kind: 'idea',
      body: 'Holidays',
    })
    await getFeedbackStore('aligner').add({
      appSlug: 'aligner',
      screen: null,
      kind: 'bug',
      body: 'Ring',
    })

    const { result } = renderHook(() => useFeedback('aligner'))
    await waitFor(() => expect(result.current.notes).toMatchObject([{ body: 'Ring' }]))
    await getFeedbackStore().reload()
    expect(getFeedbackStore().getSnapshot().notes).toHaveLength(2)
  })

  it('shows notes as they are added', async () => {
    const { result } = renderHook(() => useFeedback())
    expect(result.current).toEqual({ notes: [], hasFailed: false })

    await act(() =>
      getFeedbackStore().add({
        appSlug: 'aligner',
        screen: null,
        kind: 'idea',
        body: 'Bigger ring',
      }),
    )
    expect(result.current.notes).toMatchObject([{ body: 'Bigger ring' }])
  })

  it('reads again on coming back to the app, for notes written on another device', async () => {
    const store = getFeedbackStore()
    const reload = vi.spyOn(store, 'reload')
    renderHook(() => useFeedback())
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(reload).toHaveBeenCalled())
  })
})

describe('liveFeedback', () => {
  it('runs each use case as a server action', () => {
    expect(liveFeedback).toEqual({
      list: actions.listNotes,
      add: actions.addNote,
      setStatus: actions.setStatus,
      edit: actions.edit,
      remove: actions.remove,
      restore: actions.restore,
      importNotes: actions.importNotes,
    })
  })
})
