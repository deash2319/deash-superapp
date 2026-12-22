import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { WeddingGuestsScreen } from './wedding-guests.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const renderGuests = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingGuestsScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { name: 'Guest list' })
}

const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })

it('counts people by where they are invited and how they answered', async () => {
  await renderGuests()
  const filters = screen.getByRole('group', { name: 'Show' })
  expect(filters).toHaveTextContent('All 22Church 16Dinner 17Not inviting 1')
  expect(screen.getByText('Church: 10 yes · 1 maybe · 0 no · 5 waiting')).toBeInTheDocument()
  expect(screen.getByText('Dinner: 13 yes · 1 maybe · 1 no · 2 waiting')).toBeInTheDocument()
  const totals = screen.getByRole('region', { name: 'Guest totals' })
  expect(totals).toHaveTextContent('At church16At dinner17Not inviting1')
  expect(screen.getByRole('link', { name: '+ Add guest' })).toHaveAttribute(
    'href',
    '/wedding/guests/new',
  )
})

it('shows each group with its people, dietary needs, and badges coloured by answer', async () => {
  await renderGuests()
  expect(row('The Rivera family')).toHaveTextContent(
    'Ana Rivera · church Yes, dinner YesBen Rivera · church Yes, dinner Yes',
  )
  expect(row('Priya & Sam')).toHaveTextContent('Vegetarian')
  expect(row('Priya & Sam')).toHaveTextContent('Church: Yes. Dinner: Yes.')
  expect(row('Pastor Lim')).toHaveTextContent('Church: Yes. Dinner: Not invited.')
  // Church and dinner answered apart: Noah comes to the church but not the dinner.
  expect(row('Noah')).toHaveTextContent('Church: Yes. Dinner: No.')
  expect(row('Noah').querySelectorAll('[data-answer]')[1]).toHaveAttribute('data-answer', 'no')
  expect(row('Cousin Dev')).toHaveTextContent('Not invited to either')
})

it("guests list shows each person's answers, with Maybe and its month", async () => {
  await renderGuests()
  // Sample "today" is 15 Jan 2030; Mei asked us to check back three months on.
  expect(row('Mei & Tom')).toHaveTextContent(
    'Mei · church Maybe (April 2030), dinner Maybe (April 2030)Tom · church Waiting, dinner Waiting',
  )
  expect(row('Mei & Tom')).toHaveTextContent('Church: Mixed. Dinner: Mixed.')
})

it('under Church or Dinner, counts each answer and shows that event’s answer on the row', async () => {
  await renderGuests()
  fireEvent.click(screen.getByRole('button', { name: 'Dinner 17' }))
  const answers = screen.getByRole('group', { name: 'Dinner answers' })
  expect(answers).toHaveTextContent('All 17Yes 13Maybe 1No 1Waiting 2')
  expect(row('Noah')).toHaveTextContent(/No$/)
  fireEvent.click(within(answers).getByRole('button', { name: 'No 1' }))
  expect(row('Noah')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Kai/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Church 16' }))
  expect(screen.getByRole('group', { name: 'Church answers' })).toHaveTextContent(
    'All 16Yes 10Maybe 1No 0Waiting 5',
  )
  expect(row('Noah')).toHaveTextContent(/Yes$/)
  expect(row('Kai')).toBeInTheDocument()
})

it('filters the list', async () => {
  await renderGuests()
  fireEvent.click(screen.getByRole('button', { name: 'Church 16' }))
  expect(screen.getByRole('button', { name: 'Church 16' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: /^Jun/ })).not.toBeInTheDocument()
  expect(row('Pastor Lim')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Not inviting 1' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

it('changes an answer and where they are invited straight from the list', async () => {
  await renderGuests()
  fireEvent.click(row('Kai'))
  expect(row('Kai')).toHaveAttribute('aria-expanded', 'true')
  const editor = screen
    .getByRole('group', { name: 'Kai, church' })
    .closest('div[id]') as HTMLElement
  expect(within(editor).getByText('Gluten-free')).toBeInTheDocument()
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Kai, church' })).getByRole('button', { name: 'Yes' }),
  )
  expect(await screen.findByText('Church: 11 yes · 1 maybe · 0 no · 4 waiting')).toBeInTheDocument()
  fireEvent.click(within(editor).getByRole('button', { name: 'Dinner' }))
  expect(await screen.findByRole('button', { name: 'Dinner 16' })).toBeInTheDocument()
  expect(row('Kai')).toHaveTextContent('Church: Yes. Dinner: Not invited.')
  expect(within(editor).getByRole('link', { name: 'Edit Kai' })).toHaveAttribute(
    'href',
    '/wedding/guests/invite-8',
  )
  fireEvent.click(row('Kai'))
  expect(screen.queryByRole('group', { name: 'Kai, church' })).not.toBeInTheDocument()
})

it('starts with an empty list', async () => {
  await renderGuests('empty')
  expect(screen.getByText('No guests yet')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Show' })).toHaveTextContent('All 0')
})
