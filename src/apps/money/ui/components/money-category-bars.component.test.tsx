import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MoneyCategoryBars } from './money-category-bars.component'

describe('MoneyCategoryBars', () => {
  it('shows each category with its spending, and its budget when it has one', () => {
    render(
      <MoneyCategoryBars
        label="Spending"
        bars={[
          { id: 'food', name: 'Food', spentCents: 44_000, budgetCents: 40_000 },
          { id: 'fun', name: 'Fun', spentCents: 13_299, budgetCents: null },
        ]}
      />,
    )
    const items = within(screen.getByRole('list', { name: 'Spending' })).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Food $440 of $400')
    expect(items[1]).toHaveTextContent('Fun $132.99')
  })

  it('shows nothing for a month with no spending', () => {
    const { container } = render(<MoneyCategoryBars label="Spending" bars={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
