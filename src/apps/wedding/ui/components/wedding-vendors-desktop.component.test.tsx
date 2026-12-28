import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingVendorFormScreen } from '../screens/wedding-vendor-form.screen'
import { WeddingVendorsScreen } from '../screens/wedding-vendors.screen'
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

const renderVendors = async (ui = <WeddingVendorsScreen />) => {
  render(<WeddingStore start="sample">{ui}</WeddingStore>)
  await screen.findByRole('heading', { name: 'Vendors', level: 1 })
}
const vendors = () => screen.getByRole('table', { name: 'Vendors' })

it('shows every vendor with contact, paid, still to pay and the reminder', async () => {
  await renderVendors()
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(
    within(vendors())
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent),
  ).toEqual(['Vendor', 'Category', 'Contact', 'Paid', 'Still to pay', 'Reminder'])
  const garden = within(vendors()).getByRole('button', { name: 'Garden Hall' }).closest('tr')!
  expect(garden).toHaveTextContent('Ms Tan')
  expect(screen.getByLabelText('Vendor totals')).toHaveTextContent(/paid.*due soon/)
})

it('opens the form beside the list', async () => {
  await renderVendors()
  fireEvent.click(within(vendors()).getByRole('button', { name: 'Garden Hall' }))
  const form = screen.getByRole('region', { name: 'Garden Hall' })
  expect(within(form).getByLabelText('Name')).toHaveValue('Garden Hall')
  // Its payments link to Expenses, which opens that payment in its own panel.
  expect(within(form).getAllByRole('link')[0]).toHaveAttribute(
    'href',
    expect.stringMatching(/^\/wedding\/expenses\//),
  )
  expect(vendors()).toBeInTheDocument()
})

it('saving updates the row and closes the panel', async () => {
  await renderVendors()
  fireEvent.click(within(vendors()).getByRole('button', { name: 'Garden Hall' }))
  const form = screen.getByRole('region', { name: 'Garden Hall' })
  fireEvent.change(within(form).getByLabelText('Contact name (optional)'), {
    target: { value: 'Mr Lee' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Save vendor' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Vendor saved'))
  expect(screen.queryByRole('region', { name: 'Garden Hall' })).not.toBeInTheDocument()
  const garden = within(vendors()).getByRole('button', { name: 'Garden Hall' }).closest('tr')!
  expect(garden).toHaveTextContent('Mr Lee')
})

it('/wedding/vendors/<id> opens the list with that vendor open', async () => {
  await renderVendors(<WeddingVendorFormScreen vendorId="vendor-1" />)
  expect(screen.getByRole('region', { name: 'Garden Hall' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(router.replace).toHaveBeenCalledWith('/wedding/vendors')
})
