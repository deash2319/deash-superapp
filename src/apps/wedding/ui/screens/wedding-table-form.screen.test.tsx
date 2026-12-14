import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingTableFormScreen } from './wedding-table-form.screen'

const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const Saved = () => {
  const { data } = useWeddingStore()
  return (
    <ul aria-label="Saved">
      {data.tables.map((table) => (
        <li key={table.id}>
          {`${table.name}: ${table.seats} seats, ${data.guests.filter((g) => g.tableId === table.id).length} seated`}
        </li>
      ))}
      <li>{`Default ${data.settings.defaultTableSeats}`}</li>
    </ul>
  )
}

const renderForm = async (tableId: string | null) => {
  render(
    <WeddingStore start="sample">
      <WeddingTableFormScreen tableId={tableId} />
      <Saved />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1 })
}

const saved = () => screen.getByRole('list', { name: 'Saved' })
const stepper = (name: string) => within(screen.getByRole('group', { name }))

it('adds a table named and sized for the next one', async () => {
  expect(await renderForm(null)).toHaveTextContent('Add table')
  expect(screen.getByLabelText('Table name')).toHaveValue('Table 5')
  expect(stepper('Seats at this table').getByRole('status')).toHaveTextContent('6')
  fireEvent.click(stepper('Seats at this table').getByRole('button', { name: 'More seats' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save table' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Table 5: 7 seats, 0 seated'))
  expect(toast).toHaveBeenCalledWith('Table added')
  expect(router.push).toHaveBeenCalledWith('/wedding/seating')
})

it('lowers the seats and says who will lose theirs', async () => {
  expect(await renderForm('table-1')).toHaveTextContent('Edit table')
  expect(screen.getByText(/^6 seated · 0 seats free\. If you lower/)).toBeInTheDocument()
  fireEvent.click(stepper('Seats at this table').getByRole('button', { name: 'Fewer seats' }))
  fireEvent.click(stepper('Seats at this table').getByRole('button', { name: 'Fewer seats' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save table' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Table 1 · Family: 4 seats, 4 seated'))
})

it('changes the seats new tables get', async () => {
  await renderForm('table-3')
  fireEvent.click(stepper('Default seats per table').getByRole('button', { name: 'More seats' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save table' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Default 7'))
})

it('unseats one guest', async () => {
  await renderForm('table-2')
  fireEvent.click(screen.getByRole('button', { name: 'Unseat Jun' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Table 2 · Friends: 6 seats, 4 seated'))
  expect(screen.queryByRole('button', { name: 'Unseat Jun' })).not.toBeInTheDocument()
})

it('asks for a name', async () => {
  await renderForm('table-3')
  fireEvent.change(screen.getByLabelText('Table name'), { target: { value: ' ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save table' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Name the table.')
})

it('removes a table after asking', async () => {
  await renderForm('table-2')
  fireEvent.click(screen.getByRole('button', { name: 'Remove this table' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Table 2 · Friends removed'))
  expect(saved()).not.toHaveTextContent('Table 2')
})

it('says so when the table is gone', async () => {
  await renderForm('no-such-table')
  expect(screen.getByText('That table is gone')).toBeInTheDocument()
})
