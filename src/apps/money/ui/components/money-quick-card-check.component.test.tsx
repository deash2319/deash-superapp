import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { MccRule } from '../../domain/money-mcc.entity'
import { MoneyQuickCardCheck } from './money-quick-card-check.component'

const rule = (cardId: string, list: MccRule['list'], from: number, to = from): MccRule => ({
  id: `${cardId}${from}`,
  cardId,
  list,
  from,
  to,
  note: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
})
const cards = [
  { id: 'a', label: 'Your Everyday' },
  { id: 'b', label: 'Your Travel' },
  { id: 'c', label: "Alex's Points" },
]
const rules = [rule('a', 'earns', 5811, 5814), rule('b', 'excluded', 5812)]

describe('MoneyQuickCardCheck', () => {
  it('gives every card’s answer once four digits are in, in the Cards tab’s words', async () => {
    render(<MoneyQuickCardCheck cards={cards} rules={rules} />)
    const input = screen.getByRole('textbox', { name: /Merchant category code/ })
    await userEvent.type(input, '58a1')
    expect(input).toHaveValue('581')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    await userEvent.type(input, '2')
    expect(screen.getByText('Restaurants')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Your EverydayEarns', "Your TravelDoesn't earn", "Alex's PointsNot on its lists"])
  })

  it('points to Money when there are no cards yet', () => {
    render(<MoneyQuickCardCheck cards={[]} rules={[]} />)
    expect(screen.getByRole('link', { name: 'Add your cards in Money' })).toHaveAttribute(
      'href',
      '/money/cards',
    )
  })
})
