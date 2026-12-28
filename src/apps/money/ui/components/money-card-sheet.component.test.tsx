import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createCardMocks } from '../../server/money-cards.container'
import { createMoneyMocks } from '../../server/money.container'
import { expiryWords, MoneyCardSheet, termsCheckedWords } from './money-card-sheet.component'
import { CARDS_TODAY, renderInCards } from './money-cards.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const { cards, rules } = createCardMocks(createMoneyMocks(CARDS_TODAY).people, CARDS_TODAY)
const [mine, theirs] = cards as [(typeof cards)[0], (typeof cards)[0]]

describe('expiryWords and termsCheckedWords', () => {
  it('say when a card runs out', () => {
    expect(expiryWords({ ...mine, expiry: { month: 3, year: 2028 } }, '2027-03-10')).toBe(
      'Expires at the end of March 2028',
    )
    expect(expiryWords({ ...mine, expiry: { month: 2, year: 2027 } }, '2027-03-10')).toBe(
      'Expired at the end of February 2027',
    )
    expect(expiryWords({ ...mine, expiry: null }, '2027-03-10')).toBe('No expiry date added')
  })

  it('say when the terms were last read', () => {
    expect(termsCheckedWords(null, '2027-03-10')).toBe('Not checked yet')
    expect(termsCheckedWords('2027-03-10', '2027-03-10')).toBe('Checked today')
    expect(termsCheckedWords('2027-03-09', '2027-03-10')).toBe('Checked yesterday')
    expect(termsCheckedWords('2026-12-30', '2027-03-10')).toBe('Checked 30 Dec 2026, 70 days ago')
  })
})

describe('MoneyCardSheet', () => {
  const renderSheet = (card: typeof mine) => {
    const onEdit = vi.fn()
    renderInCards(
      <MoneyCardSheet
        card={card}
        rules={rules}
        checks={[]}
        today="2027-03-10"
        onClose={vi.fn()}
        onEdit={onEdit}
      />,
    )
    return onEdit
  }

  it('shows your card with its checks, terms and lists, and lets you edit it', async () => {
    const user = userEvent.setup()
    const onEdit = renderSheet(mine)
    const sheet = await screen.findByRole('dialog', { name: 'Your Everyday Cashback ·· 4242' })
    expect(within(sheet).getByText('Day 7 of each month')).toBeInTheDocument()
    expect(within(sheet).getByText('1 March each year')).toBeInTheDocument()
    expect(within(sheet).getByText('Check the March bill is paid')).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: /Open the bank's terms/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    )
    expect(within(sheet).getByText('5811–5814 · Dining')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Edit card' }))
    expect(onEdit).toHaveBeenCalledWith(mine)
  })

  it("shows Ash's card to tick off, not to change", async () => {
    renderSheet(theirs)
    const sheet = await screen.findByRole('dialog', { name: "Ash's Travel Miles" })
    expect(within(sheet).getByText(/only its holder changes it/)).toBeInTheDocument()
    expect(within(sheet).getByText('No terms added yet.')).toBeInTheDocument()
    expect(within(sheet).getAllByRole('button', { name: /^Done: / }).length).toBeGreaterThan(0)
    expect(within(sheet).queryByRole('button', { name: 'Edit card' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Remove card' })).not.toBeInTheDocument()
  })

  it('stays closed with no card', () => {
    renderInCards(
      <MoneyCardSheet
        card={null}
        rules={[]}
        checks={[]}
        today="2027-03-10"
        onClose={vi.fn()}
        onEdit={vi.fn()}
      />,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
