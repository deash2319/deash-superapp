import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { FEEDBACK_STORAGE_KEY } from './feedback.store'
import { getFeedbackStore, useFeedbackNotes } from './use-feedback.hook'

beforeEach(async () => {
  await getFeedbackStore().restart('empty')
})

it('shares one store across the page', () => {
  expect(getFeedbackStore()).toBe(getFeedbackStore())
})

it('shows notes as they are added', async () => {
  const { result } = renderHook(() => useFeedbackNotes())
  expect(result.current).toEqual([])

  await act(() =>
    getFeedbackStore().add({ appSlug: 'aligner', screen: null, kind: 'idea', body: 'Bigger ring' }),
  )
  expect(result.current).toMatchObject([{ body: 'Bigger ring' }])
})

it('picks up a note another tab saved', async () => {
  const { result } = renderHook(() => useFeedbackNotes())
  const saved = [
    {
      note: {
        id: 'other-tab',
        appSlug: 'calendar',
        screen: null,
        kind: 'bug',
        body: 'Week view scrolls back',
        status: 'open',
        createdAt: '2026-12-12T10:00:00.000Z',
        doneAt: null,
      },
      isDeleted: false,
    },
  ]
  localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(saved))
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: FEEDBACK_STORAGE_KEY }))
  })

  await waitFor(() => expect(result.current).toMatchObject([{ id: 'other-tab' }]))
})
