import { render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  amountDraftOf,
  readAmount,
  withRate,
  type AmountDraft,
} from '../../domain/money-amount-draft.entity'
import {
  LAST_CURRENCY_KEY,
  RATES_KEY,
  useLoadMoneyRates,
  useMoneyRates,
} from '../hooks/use-money-rates.hook'
import { MoneyAmountField } from './money-amount-field.component'

const keep = (date = '2027-01-01') =>
  localStorage.setItem(
    RATES_KEY,
    JSON.stringify({ readOn: '2027-01-02', rates: { date, perSgd: { JPY: 125, MYR: 3.2 } } }),
  )

const Field = ({ start }: { start: AmountDraft }) => {
  const [typed, setDraft] = useState(start)
  const draft = withRate(typed, useMoneyRates().rates)
  return (
    <>
      <MoneyAmountField value={typed} saved={start} onChange={setDraft} today="2027-01-02" />
      <output>{JSON.stringify(readAmount(draft))}</output>
    </>
  )
}
const reading = () => JSON.parse(screen.getAllByRole('status').at(-1)?.textContent ?? '')
const setup = (start = amountDraftOf(null)) => {
  render(<Field start={start} />)
  return userEvent.setup()
}

beforeEach(() => localStorage.clear())

describe('MoneyAmountField', () => {
  it('is in SGD to begin with, and says nothing more', async () => {
    const user = setup()
    await user.type(screen.getByLabelText('Amount (SGD)'), '12.50')
    expect(reading()).toEqual({ amountCents: 1250, overseas: null })
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows about how much an overseas amount is, and takes what the card charged', async () => {
    keep()
    const user = setup()
    await user.selectOptions(screen.getByLabelText('Currency'), 'JPY ¥')
    await user.type(screen.getByLabelText('Amount (JPY)'), '3,200')
    expect(screen.getByText('About S$25.60 (estimate)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Use card amount' }))
    const card = screen.getByLabelText('What the card charged (SGD)')
    // Nothing is taken for the card's amount until someone types it.
    expect(reading().amountCents).toBeNull()
    expect(card).toHaveFocus()
    expect(card).toHaveAttribute('placeholder', '25.60')
    await user.type(card, '26.12')
    expect(reading()).toEqual({
      amountCents: 2612,
      overseas: { currency: 'JPY', amount: 3200, rate: 125, isEstimate: false },
    })
    await user.click(screen.getByRole('button', { name: 'Use the estimate' }))
    expect(reading()).toMatchObject({ amountCents: 2560, overseas: { isEstimate: true } })
  })

  it('asks for the SGD amount when this phone has no rate', async () => {
    const user = setup()
    await user.selectOptions(screen.getByLabelText('Currency'), 'JPY ¥')
    await user.type(screen.getByLabelText('Amount (JPY)'), '3200')
    expect(screen.getByText('There is no rate for JPY on this phone yet.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('What it came to (SGD)'), '25')
    expect(reading()).toMatchObject({ amountCents: 2500, overseas: { rate: null } })
    expect(screen.queryByRole('button', { name: 'Use the estimate' })).toBeNull()
  })

  it('offers the estimate for a bill typed without a rate, once there is one', async () => {
    keep()
    const overseas = { currency: 'JPY', amount: 3200, rate: null, isEstimate: false } as const
    const user = setup(amountDraftOf({ amountCents: 2500, overseas }))
    expect(screen.getByLabelText('What it came to (SGD)')).toHaveValue('25.00')
    expect(screen.queryByText(/There is no rate/)).toBeNull()
    expect(reading()).toMatchObject({ amountCents: 2500, overseas })
    await user.click(screen.getByRole('button', { name: 'Use the estimate' }))
    expect(reading()).toMatchObject({ amountCents: 2560, overseas: { rate: 125 } })
  })

  it('goes back to the saved card amount when a currency was picked by mistake', async () => {
    keep()
    const overseas = { currency: 'JPY', amount: 3200, rate: 120, isEstimate: false } as const
    const user = setup(amountDraftOf({ amountCents: 2612, overseas }))
    const before = reading()
    await user.selectOptions(screen.getByLabelText('Currency'), 'MYR RM')
    await user.selectOptions(screen.getByLabelText('Currency'), 'JPY ¥')
    expect(reading()).toEqual(before)
  })

  it('goes by newer rates that arrive while it is open', async () => {
    keep('2026-12-20')
    const user = setup()
    await user.selectOptions(screen.getByLabelText('Currency'), 'JPY ¥')
    await user.type(screen.getByLabelText('Amount (JPY)'), '3200')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ date: '2027-01-02', perSgd: { JPY: 128 } })),
    )
    localStorage.removeItem(RATES_KEY)
    renderHook(() => useLoadMoneyRates('2027-01-02', true))
    expect(await screen.findByText('About S$25.00 (estimate)')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('says which day an old rate is of', async () => {
    keep('2026-12-20')
    const user = setup()
    await user.selectOptions(screen.getByLabelText('Currency'), 'JPY ¥')
    await user.type(screen.getByLabelText('Amount (JPY)'), '3200')
    expect(screen.getByText('About S$25.60 (estimate, rate of 20 Dec)')).toBeInTheDocument()
  })

  it('offers the currency used last first', () => {
    localStorage.setItem(LAST_CURRENCY_KEY, 'MYR')
    setup()
    const options = within(screen.getByLabelText('Currency')).getAllByRole('option')
    expect(options.slice(0, 3).map((option) => option.textContent)).toEqual([
      'MYR RM',
      'SGD S$',
      'JPY ¥',
    ])
    expect(screen.getByLabelText('Currency')).toHaveValue('SGD')
  })
})
