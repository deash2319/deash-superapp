import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyCategoryIcon } from './money-category-icon.component'

const textOf = (category: { name: string; icon: string | null } | null) =>
  render(<MoneyCategoryIcon category={category} />).container

it('shows the emoji, or the first letter of a category without one', () => {
  expect(textOf({ name: 'Ramen', icon: '🍜' })).toHaveTextContent('🍜')
  expect(textOf({ name: 'pets', icon: null })).toHaveTextContent('P')
})

it('shows a tag for a bill that needs sorting', () => {
  const tile = textOf(null)
  expect(tile).toHaveTextContent('')
  expect(tile.querySelector('svg')).toBeInTheDocument()
})
