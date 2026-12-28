import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createCardMocks } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import {
  MoneyCardFormSheet,
  readCardForm,
  readExpiryYear,
  type CardFormTarget,
} from './money-card-form-sheet.component'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const [mine] = createCardMocks(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY).cards

const renderForm = (target: CardFormTarget) => {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  renderInCards(<MoneyCardFormSheet target={target} onClose={onClose} onSaved={onSaved} />)
  return { onClose, onSaved }
}

const formOf = (fields: Record<string, string>) => {
  const form = new FormData()
  const all = { name: 'Card', rewardType: 'cashback', ...fields }
  Object.entries(all).forEach(([key, value]) => form.set(key, value))
  return form
}

describe('readExpiryYear', () => {
  it('reads the year as printed on the card', () => {
    expect(readExpiryYear('28')).toBe(2028)
    expect(readExpiryYear('2028')).toBe(2028)
    expect(readExpiryYear('8')).toBeNull()
    expect(readExpiryYear('202')).toBeNull()
  })
})

describe('readCardForm', () => {
  it.each([
    [{ name: ' ' }, 'Give the card a name'],
    [{ lastFour: '123' }, 'last four digits'],
    [{ expiryMonth: '3' }, 'expiry month and year together'],
    [{ expiryYear: '28' }, 'expiry month and year together'],
    [{ expiryMonth: '3', expiryYear: '1999' }, 'as printed on the card'],
    [{ feeCheckMonth: '2' }, 'both the month and the day'],
    [{ feeCheckMonth: '2', feeCheckDay: '30' }, 'February has no day 30.'],
    [{ termsUrl: 'http://bank.example' }, 'must start with https://'],
    [{ notes: 'My card 4242 4242 4242 4242' }, 'looks like a whole card number'],
    [{ notes: 'x'.repeat(501) }, 'notes under 500'],
  ])('says what is wrong with %o', (fields, message) => {
    const read = readCardForm(formOf(fields), null)
    expect('error' in read && read.error).toContain(message)
  })

  it('reads a whole form', () => {
    const read = readCardForm(
      formOf({
        name: ' Everyday ',
        issuer: '',
        lastFour: '0001',
        expiryMonth: '12',
        expiryYear: '29',
        billCheckDay: '31',
        feeCheckMonth: '2',
        feeCheckDay: '29',
        termsUrl: 'https://bank.example/terms',
        termsCheckedOn: '2027-03-01',
      }),
      'card-1',
    )
    expect(read).toEqual({
      draft: {
        id: 'card-1',
        name: 'Everyday',
        issuer: null,
        lastFour: '0001',
        rewardType: 'cashback',
        expiryMonth: 12,
        expiryYear: 2029,
        feeCheckMonth: 2,
        feeCheckDay: 29,
        billCheckDay: 31,
        termsUrl: 'https://bank.example/terms',
        termsNotes: null,
        termsCheckedOn: '2027-03-01',
        notes: null,
      },
    })
  })
})

describe('MoneyCardFormSheet', () => {
  it('adds a card from the form', async () => {
    const user = userEvent.setup()
    const { onClose, onSaved } = renderForm('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a card' })
    await user.type(within(sheet).getByLabelText('Card name'), 'Groceries Plus')
    await user.selectOptions(within(sheet).getByLabelText('Expiry month'), '6')
    await user.type(within(sheet).getByLabelText('Expiry year'), '29')
    await user.selectOptions(within(sheet).getByLabelText('Check the bill is paid on'), '25')
    await user.click(within(sheet).getByRole('button', { name: 'Save card' }))
    expect(toast).toHaveBeenCalledWith('Card saved')
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Groceries Plus',
        expiry: { month: 6, year: 2029 },
        billCheckDay: 25,
      }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('shows what is wrong and saves nothing', async () => {
    const user = userEvent.setup()
    const { onSaved } = renderForm('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a card' })
    await user.click(within(sheet).getByRole('button', { name: 'Save card' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Give the card a name')
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('opens your card filled in, with the year as printed', async () => {
    renderForm(mine ?? null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit card' })
    expect(within(sheet).getByLabelText('Card name')).toHaveValue('Everyday Cashback')
    expect(within(sheet).getByLabelText('Last 4 digits (optional)')).toHaveValue('4242')
    expect(within(sheet).getByLabelText('Expiry year')).toHaveValue('29')
    expect(within(sheet).getByLabelText('Fee check month')).toHaveValue('3')
    expect(within(sheet).getByLabelText('Fee check day')).toHaveValue('1')
    expect(within(sheet).getByLabelText('Link to the terms (optional)')).toHaveValue(
      'https://example.com/everyday-cashback-terms',
    )
  })
})
