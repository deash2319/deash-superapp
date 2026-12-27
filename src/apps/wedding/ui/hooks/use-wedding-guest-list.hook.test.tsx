import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { WeddingStore } from '../components/wedding-store.component'
import { quickDraft, useWeddingGuestList } from './use-wedding-guest-list.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const wrapper = ({ children }: { children: ReactNode }) => (
  <WeddingStore start="sample">{children}</WeddingStore>
)

const renderList = async () => {
  const hook = renderHook(() => useWeddingGuestList(), { wrapper })
  await waitFor(() => expect(hook.result.current.data.invites.length).toBeGreaterThan(0))
  return hook
}

it("builds the group's draft with one person's change", () => {
  const invite = { id: 'i', name: 'Mei & Tom', notes: 'Note' }
  const person = {
    id: 'mei',
    name: 'Mei',
    attendsChurch: true,
    attendsDinner: true,
    churchRsvp: 'waiting' as const,
    dinnerRsvp: 'waiting' as const,
    dietary: [],
    dietaryOther: null,
  }
  const people = [person, { ...person, id: 'tom', name: 'Tom' }] as never
  expect(quickDraft(invite, people, 1, { dinnerRsvp: 'yes' })).toEqual({
    name: 'Mei & Tom',
    notes: 'Note',
    dietary: [],
    dietaryOther: null,
    // Only the answer changed here is sent, so a reply given meanwhile stays.
    people: [
      { id: 'mei', name: 'Mei', attendsChurch: true, attendsDinner: true },
      { id: 'tom', name: 'Tom', attendsChurch: true, attendsDinner: true, dinnerRsvp: 'yes' },
    ],
    removedIds: [],
  })
})

it('filters by event and answer, and counts', async () => {
  const { result } = await renderList()
  act(() => result.current.pickFilter('dinner'))
  expect(result.current.event).toBe('dinner')
  act(() => result.current.setAnswer('no'))
  expect(result.current.shown.map((invite) => invite.name)).toEqual(['Noah'])
  act(() => result.current.pickFilter('all'))
  expect(result.current.answer).toBe('all')
})

it('shows a picked answer at once and marks the group busy until it saves', async () => {
  const { result } = await renderList()
  const invite = result.current.data.invites.find((each) => each.name === 'Kai')!
  const people = result.current.peopleOf(invite)
  let saving: Promise<boolean> = Promise.resolve(false)
  act(() => {
    saving = result.current.saveAnswers(invite, people, 0, { dinnerRsvp: 'yes' })
  })
  expect(result.current.isSaving(invite.id)).toBe(true)
  expect(result.current.shownPerson(people[0]!).dinnerRsvp).toBe('yes')
  await act(async () => void (await saving))
  expect(result.current.isSaving(invite.id)).toBe(false)
  const saved = result.current.peopleOf(invite)[0]!
  expect(saved.dinnerRsvp).toBe('yes')
})
