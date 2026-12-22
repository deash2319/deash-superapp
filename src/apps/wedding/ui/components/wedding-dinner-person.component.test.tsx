import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { categoryIdsOf } from '../../domain/wedding-category.entity'
import { NEW_GUEST_FIELDS } from '../../domain/wedding-invite.entity'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { describeGuest, rsvpLine, WeddingDinnerPerson } from './wedding-dinner-person.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

/** Kai from the sample planner, as the store has them now. */
const Kai = () => {
  const { data } = useWeddingStore()
  const kai = data.guests.find((guest) => guest.id === 'guest-8-1')
  if (!kai) return null
  const ids = categoryIdsOf(kai.id, data.guestCategories, data.categories)
  return (
    <>
      <p data-testid="kai">{`${kai.name}|${kai.side}|${ids.length}`}</p>
      <WeddingDinnerPerson
        guest={kai}
        categories={data.categories}
        categoryIds={ids}
        duplicates={[]}
      />
    </>
  )
}

const renderKai = async () => {
  render(
    <WeddingStore start="sample">
      <Kai />
    </WeddingStore>,
  )
  return screen.findByTestId('kai')
}

it('tells two people of one name apart by their list and groups', () => {
  const guest = {
    ...NEW_GUEST_FIELDS,
    dietary: [],
    id: 'g',
    inviteId: 'i',
    name: 'Nat',
    position: 0,
  }
  expect(describeGuest({ ...guest, side: 'ash' }, ['Church friends', 'AC'])).toBe(
    "Ash's list · Church friends, AC",
  )
  expect(describeGuest(guest, [])).toBe('Both lists')
})

it('shows both answers, and their own reply-by date when they have one', () => {
  const guest = {
    ...NEW_GUEST_FIELDS,
    dietary: [],
    id: 'g',
    inviteId: 'i',
    name: 'Nat',
    position: 0,
    churchRsvp: 'yes' as const,
    dinnerRsvp: 'maybe' as const,
  }
  expect(rsvpLine(guest)).toBe('RSVP: Church Yes · Dinner Maybe')
  expect(rsvpLine({ ...guest, attendsDinner: false, replyBy: '2027-04-14' })).toBe(
    'RSVP: Church Yes · Dinner not invited · reply by 14 April 2027',
  )
})

it('renames, changes the side and the groups of a person', async () => {
  const readout = await renderKai()
  expect(readout).toHaveTextContent('Kai|ash|1')
  expect(screen.queryByRole('region', { name: 'Same name' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Family, dietary needs and notes' })).toHaveAttribute(
    'href',
    '/wedding/guests/invite-8',
  )

  expect(screen.getByRole('button', { name: 'Rename' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Kai Tan' } })
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
  await vi.waitFor(() => expect(readout).toHaveTextContent('Kai Tan|ash|1'))
  expect(toast).toHaveBeenCalledWith('Renamed to Kai Tan')

  fireEvent.click(
    within(screen.getByRole('group', { name: 'Whose list' })).getByRole('button', { name: 'Deon' }),
  )
  await vi.waitFor(() => expect(readout).toHaveTextContent('Kai Tan|deon|1'))

  fireEvent.click(
    within(screen.getByRole('group', { name: 'Groups' })).getByRole('button', { name: 'Work' }),
  )
  await vi.waitFor(() => expect(readout).toHaveTextContent('Kai Tan|deon|2'))
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Groups' })).getByRole('button', { name: 'Uni' }),
  )
  await vi.waitFor(() => expect(readout).toHaveTextContent('Kai Tan|deon|1'))

  fireEvent.change(screen.getByLabelText('New group'), { target: { value: 'Hall' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  await vi.waitFor(() => expect(readout).toHaveTextContent('Kai Tan|deon|2'))
  expect(
    within(screen.getByRole('group', { name: 'Groups' })).getByRole('button', { name: 'Hall' }),
  ).toHaveAttribute('aria-pressed', 'true')
})
