import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MoneyInsights } from './money-insights.component'

describe('MoneyInsights', () => {
  it('lists the tips under "Worth a look"', () => {
    render(
      <MoneyInsights
        insights={[
          { kind: 'over-budget', text: 'Food is $40 over its $400 budget.', categoryId: 'food' },
          { kind: 'needs-category', text: '1 charge needs a category.', categoryId: null },
        ]}
      />,
    )
    expect(screen.getByRole('region', { name: 'Worth a look' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Food is $40 over its $400 budget.',
      '1 charge needs a category.',
    ])
  })

  it('hides the card when there is nothing to say', () => {
    const { container } = render(<MoneyInsights insights={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
