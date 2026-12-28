import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { formatMoney } from '../../domain/money-amount.entity'
import { splitReceipt } from '../../domain/money-receipt.entity'
import { MOCK_RECEIPT } from '../../server/money.container'
import { MoneyStore } from '../components/money-store.component'
import { MoneySplitScreen, readLines } from './money-split.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

// jsdom draws no pictures; the shrinking has its own tests.
const shrinkPhoto = vi.hoisted(() => vi.fn())
vi.mock('../hooks/use-money-receipt-photo.hook', () => ({
  useMoneyReceiptPhoto: () => shrinkPhoto,
}))

beforeEach(() => {
  shrinkPhoto.mockResolvedValue({ mimeType: 'image/jpeg', base64: 'abcd' })
})

const today = new Date(2026, 11, 20, 12)
const RATES = { servicePercent: 10, gstPercent: 9 }

const renderSplit = async () => {
  render(
    <MoneyStore start="sample" today={today}>
      <MoneySplitScreen />
    </MoneyStore>,
  )
  return screen.findByRole('heading', { level: 1, name: 'Split a bill' })
}

const owed = (cents: number) => formatMoney(cents, { exact: true })

describe('MoneySplitScreen', () => {
  it('splits typed items, with service and GST shared in proportion', async () => {
    const user = userEvent.setup()
    await renderSplit()
    const addToUs = screen.getByRole('button', { name: 'Add to Us' })
    expect(addToUs).toBeDisabled()

    await user.type(screen.getByLabelText('Where'), 'Jumbo Seafood')
    await user.type(screen.getByLabelText('Item 1'), 'Chilli crab')
    expect(screen.getByText('Each item needs a name and a price.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Item 1 price'), '68')
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    await user.type(screen.getByLabelText('Item 2'), 'Beer')
    await user.type(screen.getByLabelText('Item 2 price'), '14')

    const both = splitReceipt(
      [
        { name: 'Chilli crab', amountCents: 6800, forWhom: 'both' },
        { name: 'Beer', amountCents: 1400, forWhom: 'both' },
      ],
      RATES,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      `Ash pays you ${owed(both.otherOwesCents)}`,
    )

    const beerTag = screen.getAllByRole('button', { name: 'For: Both. Tap to change' })[1]
    if (beerTag) await user.click(beerTag)
    const beerForAsh = splitReceipt(
      [
        { name: 'Chilli crab', amountCents: 6800, forWhom: 'both' },
        { name: 'Beer', amountCents: 1400, forWhom: 'other' },
      ],
      RATES,
    )
    expect(screen.getByRole('button', { name: 'For: Ash. Tap to change' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      `Ash pays you ${owed(beerForAsh.otherOwesCents)}`,
    )

    expect(addToUs).toBeEnabled()
    await user.click(addToUs)
    expect(toast).toHaveBeenCalledWith('Added to Us')
    expect(screen.getByLabelText('Where')).toHaveValue('')
    expect(screen.getByLabelText('Item 1')).toHaveValue('')
  })

  it('turns round when Ash paid', async () => {
    const user = userEvent.setup()
    await renderSplit()
    await user.click(screen.getByRole('button', { name: 'Ash paid' }))
    expect(screen.getByRole('button', { name: 'Ash paid' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('You pay Ash')
  })

  it('fills the bill in from a receipt photo', async () => {
    const user = userEvent.setup()
    await renderSplit()
    const photo = new File(['receipt'], 'receipt.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Receipt photo'), photo)
    expect(await screen.findByDisplayValue('Jumbo Seafood')).toBeInTheDocument()
    expect(screen.getByLabelText('Item 1')).toHaveValue('Chilli crab')
    expect(screen.getByLabelText('Item 5 price')).toHaveValue('14.00')
    const total = splitReceipt(
      MOCK_RECEIPT.lines.map((line) => ({ ...line, forWhom: 'both' as const })),
      RATES,
    )
    expect(screen.getByRole('region', { name: 'Bill total' })).toHaveTextContent(
      `Bill total ${owed(total.totalCents)}`,
    )
  })

  it('says so when the picked file cannot be opened as a photo', async () => {
    const user = userEvent.setup()
    shrinkPhoto.mockResolvedValue(null)
    await renderSplit()
    const file = new File(['not a picture'], 'receipt.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Receipt photo'), file)
    expect(shrinkPhoto).toHaveBeenCalledWith(file)
    expect(toast.error).toHaveBeenCalledWith(
      'Could not open that photo. Try another one, or type the items in.',
    )
    expect(screen.queryByDisplayValue('Jumbo Seafood')).not.toBeInTheDocument()
  })

  it('removes an item', async () => {
    const user = userEvent.setup()
    await renderSplit()
    await user.type(screen.getByLabelText('Item 1'), 'Chilli crab')
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    await user.type(screen.getByLabelText('Item 2'), 'Beer')
    await user.click(screen.getByRole('button', { name: 'Remove item 1' }))
    expect(screen.getByLabelText('Item 1')).toHaveValue('Beer')
    expect(screen.queryByLabelText('Item 2')).not.toBeInTheDocument()
  })
})

describe('readLines', () => {
  it('skips empty lines and waits for half-filled ones', () => {
    const line = { key: 1, name: 'Beer', amount: '14', forWhom: 'both' as const }
    expect(readLines([line, { ...line, key: 2, name: '', amount: '' }])).toEqual([
      { name: 'Beer', amountCents: 1400, forWhom: 'both' },
    ])
    expect(readLines([{ ...line, amount: '' }])).toBeNull()
  })
})
