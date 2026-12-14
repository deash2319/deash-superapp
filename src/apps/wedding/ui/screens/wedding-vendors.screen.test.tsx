import { render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { vendorMoneyLine, WeddingVendorsScreen } from './wedding-vendors.screen'

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const renderVendors = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingVendorsScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { name: 'Vendors', level: 1 })
}

const TODAY = '2030-01-15'

it('says where the money with a vendor stands', () => {
  const line = (paidCents: number, toPayCents: number, nextDueOn: string | null) =>
    vendorMoneyLine({ paidCents, toPayCents, nextDueOn }, TODAY)
  expect(line(0, 0, null)).toBe('No payments yet')
  expect(line(90_000, 0, null)).toBe('$900 paid in full')
  expect(line(150_000, 200_000, '2030-01-24')).toBe('$1,500 paid · $2,000 due in 9 days')
  expect(line(0, 60_000, '2030-01-13')).toBe('$600 2 days late')
  expect(line(0, 60_000, '2030-01-14')).toBe('$600 1 day late')
  expect(line(0, 60_000, TODAY)).toBe('$600 due today')
  expect(line(0, 60_000, '2030-01-16')).toBe('$600 due tomorrow')
  expect(line(0, 60_000, null)).toBe('$600 to pay')
})

it('lists each vendor with its contact and money', async () => {
  await renderVendors()
  const rows = within(screen.getByRole('list', { name: 'Vendors' })).getAllByRole('link')
  expect(rows.map((row) => row.textContent)).toEqual([
    'Band & CoRings · Lea$1,200 paid in full',
    'Garden HallVenue · Ms Tan$1,500 paid · $2,000 due in 9 days',
    'Golden Wok CateringFood · Mr Ong$1,000 due in 40 days',
    'Northlight PhotoPhoto · Marco$600 2 days late',
    'Petal & StemFlowers · Iris$300 paid · $450 due in 100 days',
    'Silk Lane BridalAttire · Joy$900 paid in full',
  ])
  expect(rows[1]).toHaveAttribute('href', '/wedding/vendors/vendor-1')
  expect(within(rows[1]!).getByRole('img', { name: 'Reminder on' })).toBeInTheDocument()
  expect(within(rows[0]!).queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Vendor totals' })).toHaveTextContent(
    'Paid$3,900Due soon$2,600',
  )
})

it('starts with no vendors', async () => {
  await renderVendors('empty')
  expect(screen.getByText('No vendors yet')).toBeInTheDocument()
})
