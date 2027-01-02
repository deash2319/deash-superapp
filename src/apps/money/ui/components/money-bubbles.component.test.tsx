import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { testCategory } from '../../domain/money-category.fixture'
import { MoneyBubbles } from './money-bubbles.component'

it('has a bubble for each category, with its name and amount for everyone', () => {
  render(
    <MoneyBubbles
      spent={[
        { category: testCategory({ id: 'utilities', icon: '💡' }), cents: 12_000 },
        { category: testCategory({ id: 'pets' }), cents: 4_250 },
        { category: null, cents: 300 },
      ]}
    />,
  )
  const list = within(screen.getByRole('list', { name: 'Spent in each category' }))
  expect(list.getAllByRole('listitem').map((bubble) => bubble.textContent)).toEqual([
    '💡Utilities $120',
    'PPets $42.50',
    'Needs sorting $3',
  ])
})

it('writes an amount in the bubble only where it fits', () => {
  render(
    <MoneyBubbles
      spent={[
        { category: testCategory({ id: 'flights' }), cents: 1_234_567 },
        { category: testCategory({ id: 'kopi' }), cents: 180 },
      ]}
    />,
  )
  expect(screen.getByText('$12,345.67')).not.toHaveClass('sr-only')
  expect(screen.getByText('$1.80')).toHaveClass('sr-only')
})
