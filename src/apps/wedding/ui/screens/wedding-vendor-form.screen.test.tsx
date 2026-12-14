import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingVendorFormScreen } from './wedding-vendor-form.screen'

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
      {data.vendors.map((each) => (
        <li key={each.id}>
          {`${each.name}|${each.category}|${each.contactName}|${each.phone}|${each.notes};`}
        </li>
      ))}
      <li>{`Unlinked ${data.expenses.filter((each) => each.vendorId === null).length}`}</li>
    </ul>
  )
}

const renderForm = async (vendorId: string | null) => {
  render(
    <WeddingStore start="sample">
      <WeddingVendorFormScreen vendorId={vendorId} />
      <Saved />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1 })
}

const saved = () => screen.getByRole('list', { name: 'Saved' })

it('adds a vendor', async () => {
  expect(await renderForm(null)).toHaveTextContent('Add vendor')
  expect(screen.queryByRole('region', { name: 'Payments' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sweet Tiers' } })
  fireEvent.click(screen.getByRole('button', { name: 'Food' }))
  fireEvent.change(screen.getByLabelText('Phone (optional)'), { target: { value: '9123 4567' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save vendor' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Sweet Tiers|food|null|9123 4567|null;'))
  expect(toast).toHaveBeenCalledWith('Vendor added')
  expect(router.push).toHaveBeenCalledWith('/wedding/vendors')
})

it('shows a vendor with their payments and saves changes', async () => {
  expect(await renderForm('vendor-1')).toHaveTextContent('Edit vendor')
  expect(screen.getByLabelText('Name')).toHaveValue('Garden Hall')
  const payments = within(screen.getByRole('region', { name: 'Payments' }))
  expect(payments.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Venue balance$2,000 · Due in 9 days',
    'Venue deposit$1,500 · Paid',
    'Add a payment in Expenses',
  ])
  expect(payments.getByRole('link', { name: /Venue balance/ })).toHaveAttribute(
    'href',
    '/wedding/expenses/expense-2',
  )
  fireEvent.change(screen.getByLabelText('Contact name (optional)'), {
    target: { value: 'Ms Lim' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save vendor' }))
  await vi.waitFor(() => expect(saved()).toHaveTextContent('Garden Hall|venue|Ms Lim|null|null;'))
  expect(toast).toHaveBeenCalledWith('Vendor saved')
})

it('asks for a name', async () => {
  await renderForm(null)
  fireEvent.click(screen.getByRole('button', { name: 'Save vendor' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Name the vendor.')
})

it('removes a vendor and keeps their payments', async () => {
  await renderForm('vendor-1')
  expect(saved()).toHaveTextContent('Unlinked 2')
  fireEvent.click(screen.getByRole('button', { name: 'Remove this vendor' }))
  expect(screen.getByText('Remove Garden Hall? Their payments stay in Expenses.')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Garden Hall removed'))
  expect(saved()).not.toHaveTextContent('Garden Hall')
  expect(saved()).toHaveTextContent('Unlinked 4')
})

it('says so when the vendor is gone', async () => {
  await renderForm('no-such-vendor')
  expect(screen.getByText('That vendor is gone')).toBeInTheDocument()
})
