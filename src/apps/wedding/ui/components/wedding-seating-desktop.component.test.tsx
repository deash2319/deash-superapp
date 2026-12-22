import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingSeatingScreen } from '../screens/wedding-seating.screen'
import { WeddingTableFormScreen } from '../screens/wedding-table-form.screen'
import { WeddingStore } from './wedding-store.component'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

const renderSeating = async (ui = <WeddingSeatingScreen />) => {
  render(<WeddingStore start="sample">{ui}</WeddingStore>)
  await screen.findByRole('heading', { name: 'Seating', level: 1 })
}

const card = (name: string) =>
  within(screen.getByRole('list', { name: 'Tables' }))
    .getByRole('heading', { name, level: 2 })
    .closest('li') as HTMLElement
const notSeated = () => screen.getByRole('region', { name: /^Not seated yet/ })

it('shows the totals, who is not seated yet and the tables as cards', async () => {
  await renderSeating()
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByLabelText('Seating totals')).toHaveTextContent(/seated\d+to seat\d+tables\d+/)
  expect(notSeated()).toHaveTextContent('Not seated yet · 5')
  expect(card('Table 1 · Family')).toHaveTextContent('6 of 6 seats')
  expect(within(card('Table 2 · Friends')).getAllByRole('listitem')).toHaveLength(5)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('seats a picked guest from the table card', async () => {
  await renderSeating()
  fireEvent.click(within(notSeated()).getByRole('button', { name: 'Kai' }))
  expect(within(notSeated()).getByRole('button', { name: 'Kai' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(notSeated()).toHaveTextContent('Pick a table for Kai.')

  fireEvent.click(within(card('Table 3')).getByRole('button', { name: 'Seat Kai here' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Kai is at Table 3'))
  expect(card('Table 3')).toHaveTextContent('Kai')
  expect(within(notSeated()).queryByRole('button', { name: 'Kai' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Seat .* here$/ })).not.toBeInTheDocument()
})

it('a full table offers no seat', async () => {
  await renderSeating()
  fireEvent.click(within(notSeated()).getByRole('button', { name: 'Alex' }))
  expect(within(card('Table 1 · Family')).queryByRole('button', { name: /Seat/ })).toBeNull()
  expect(card('Table 1 · Family')).toHaveTextContent('Full')
  expect(
    within(card('Table 2 · Friends')).getByRole('button', { name: 'Seat Alex here' }),
  ).toBeInTheDocument()
})

it('Escape cancels the pick, and so does picking the name again', async () => {
  await renderSeating()
  const alex = within(notSeated()).getByRole('button', { name: 'Alex' })
  fireEvent.click(alex)
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(alex).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('button', { name: /^Seat .* here$/ })).not.toBeInTheDocument()

  fireEvent.click(alex)
  fireEvent.click(alex)
  expect(alex).toHaveAttribute('aria-pressed', 'false')
})

it('editing a table keeps the others in view', async () => {
  await renderSeating()
  fireEvent.click(screen.getByRole('button', { name: 'Edit Table 2 · Friends' }))
  const form = screen.getByRole('region', { name: 'Edit table' })
  expect(within(form).getByRole('heading', { name: 'Edit table' })).toHaveFocus()
  expect(within(form).getByLabelText('Table name')).toHaveValue('Table 2 · Friends')
  expect(card('Table 1 · Family')).toBeInTheDocument()
  expect(card('Table 3')).toBeInTheDocument()

  fireEvent.change(within(form).getByLabelText('Table name'), { target: { value: 'Uni' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Save table' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Table saved'))
  expect(screen.queryByRole('region', { name: 'Edit table' })).not.toBeInTheDocument()
  expect(card('Uni')).toHaveTextContent('Mei')
  expect(router.push).not.toHaveBeenCalled()
})

it('adds a table from the panel', async () => {
  await renderSeating()
  fireEvent.click(screen.getByRole('button', { name: '+ Add table' }))
  const form = screen.getByRole('region', { name: 'Add table' })
  fireEvent.click(within(form).getByRole('button', { name: 'Save table' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Table added'))
  expect(screen.getAllByRole('heading', { level: 2, name: /^Table/ }).length).toBeGreaterThan(4)
})

it('/wedding/seating/<id> opens Seating with that table open, and closing goes back', async () => {
  await renderSeating(<WeddingTableFormScreen tableId="table-2" />)
  expect(screen.getByRole('region', { name: 'Edit table' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(router.replace).toHaveBeenCalledWith('/wedding/seating')
})
