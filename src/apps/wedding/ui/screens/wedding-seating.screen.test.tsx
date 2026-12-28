import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { AppTheme } from '@/lib/ui/app-theme'
import { toast } from '@/lib/ui/toast'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { WeddingSeatingScreen } from './wedding-seating.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const renderSeating = async (start: WeddingStart = 'sample') => {
  render(
    <AppTheme slug="wedding">
      <WeddingStore start={start}>
        <WeddingSeatingScreen />
      </WeddingStore>
    </AppTheme>,
  )
  return screen.findByRole('heading', { name: 'Seating', level: 1 })
}

const table = (name: string) =>
  screen.getByRole('heading', { name, level: 2 }).closest('li') as HTMLElement

it('shows each table with who sits there and its seats', async () => {
  await renderSeating()
  expect(table('Table 1 · Family')).toHaveTextContent(
    'Aunty May, Uncle Leo, Ana Rivera, Ben Rivera, Cara Rivera, Grandma Rose',
  )
  expect(table('Table 1 · Family')).toHaveTextContent('6 of 6 seats')
  expect(table('Table 3')).toHaveTextContent('No one yet')
  expect(within(table('Table 2 · Friends')).getByRole('link')).toHaveAttribute(
    'href',
    '/wedding/seating/table-2',
  )
  expect(screen.getByRole('link', { name: '+ Add table' })).toHaveAttribute(
    'href',
    '/wedding/seating/new',
  )
  expect(screen.getByRole('region', { name: 'Seating totals' })).toHaveTextContent(
    'Seated11To seat5Tables4',
  )
})

it('lists dinner guests without a seat', async () => {
  await renderSeating()
  expect(screen.getByRole('heading', { name: 'Not seated yet · 5' })).toBeInTheDocument()
  const chips = screen.getByRole('region', { name: /Not seated yet/ })
  expect(
    within(chips)
      .getAllByRole('button')
      .map((chip) => chip.textContent),
  ).toEqual(['Kai', 'Alex', 'Jordan', 'Robin', 'Casey'])
})

it('seats a guest at a table with room', async () => {
  await renderSeating()
  fireEvent.click(screen.getByRole('button', { name: 'Kai' }))
  const sheet = await screen.findByRole('dialog', { name: 'Seat Kai' })
  expect(within(sheet).getByRole('button', { name: /Table 1 · Family/ })).toBeDisabled()
  expect(within(sheet).getByRole('button', { name: /Table 2 · Friends/ })).toHaveTextContent(
    '5 of 6 seats',
  )
  fireEvent.click(within(sheet).getByRole('button', { name: /Table 3/ }))
  expect(await screen.findByRole('heading', { name: 'Not seated yet · 4' })).toBeInTheDocument()
  expect(table('Table 3')).toHaveTextContent('Kai')
  expect(toast).toHaveBeenCalledWith('Kai is at Table 3')
})

it('starts with no tables', async () => {
  await renderSeating('empty')
  expect(screen.getByText('No tables yet')).toBeInTheDocument()
})
