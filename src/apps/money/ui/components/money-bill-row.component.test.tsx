import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testBill } from '../../domain/money-shared-expense.fixture'
import { MoneyBillRow, owedWords } from './money-bill-row.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const ramen = testBill('Supper', {
  amountCents: 4200,
  otherOwesCents: 2100,
  paidBy: 'mock-me',
  categoryId: 'mock-us-ramen',
})

const renderRow = async (bill = ramen, words: { line?: string; saving?: string } = {}) => {
  const onOpen = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyBillRow expense={bill} onOpen={onOpen} {...words} />
    </MoneyStore>,
  )
  return { onOpen, row: await screen.findByRole('button') }
}

describe('MoneyBillRow', () => {
  it('has the icon, who paid and how, the amount and who owes what, and opens', async () => {
    const user = userEvent.setup()
    const { onOpen, row } = await renderRow()
    expect(row).toHaveTextContent('🍜Supper You paid · 50/50')
    expect(row.textContent).toContain('You paid · 50/50 · Ramen $42.00 Ash owes $21.00')
    await user.click(row)
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('says what needs sorting, and what you owe', async () => {
    const { row } = await renderRow({ ...ramen, categoryId: null, paidBy: 'mock-partner' })
    expect(row).toHaveTextContent('Ash paid · Needs sorting $42.00 you owe $21.00')
  })

  it('says what was paid overseas, and while it is an estimate', async () => {
    const overseas = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const
    const { row } = await renderRow({ ...ramen, overseas })
    expect(row).toHaveTextContent('You paid · 50/50 · JPY 3,200, estimate')
    cleanup()
    const card = { ...overseas, isEstimate: false }
    const sure = await renderRow({ ...ramen, overseas: card }, { line: '2 Jan · You paid' })
    expect(sure.row).toHaveTextContent('2 Jan · You paid · JPY 3,200 · Ramen')
  })

  it('can say something else about a bill, and what it waits for, with its category still', async () => {
    const { row } = await renderRow({ ...ramen, categoryId: null }, { line: '2 Jan · You paid' })
    expect(row).toHaveTextContent('Supper 2 Jan · You paid · Needs sorting $42.00')
    cleanup()
    const unsaved = await renderRow(ramen, { saving: 'Saving' })
    expect(unsaved.row).toHaveTextContent('Supper Saving · Ramen $42.00')
  })
})

describe('owedWords', () => {
  it('says who owes what', () => {
    expect(owedWords(2100, 'Ash')).toBe('Ash owes $21.00')
    expect(owedWords(-580, 'Ash')).toBe('you owe $5.80')
    expect(owedWords(0, 'Ash')).toBe('nothing owed')
  })
})
