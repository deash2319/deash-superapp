import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { testCategory } from '../../domain/money-category.fixture'
import { MoneyCategoryPicker } from './money-category-picker.component'

const categories = [
  testCategory({ id: 'wedding' }),
  testCategory({ id: 'food', position: 1 }),
  testCategory({ id: 'ramen', parentId: 'food', icon: '🍜' }),
]

it('offers big and small categories by group, and none at all', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<MoneyCategoryPicker categories={categories} value="ramen" onChange={onChange} />)
  const food = within(screen.getByRole('group', { name: 'Food' }))
  expect(food.getAllByRole('button').map((chip) => chip.textContent)).toEqual(['Food', '🍜Ramen'])
  expect(food.getByRole('button', { name: 'Ramen' })).toHaveAttribute('aria-pressed', 'true')
  const others = within(screen.getByRole('group', { name: 'Others' }))
  await user.click(others.getByRole('button', { name: 'Wedding' }))
  await user.click(food.getByRole('button', { name: 'Food' }))
  await user.click(others.getByRole('button', { name: 'No category' }))
  expect(onChange.mock.calls).toEqual([['wedding'], ['food'], [null]])
})

it('says what having none comes to', () => {
  render(
    <MoneyCategoryPicker
      categories={[]}
      value={null}
      noneLabel="Sorted for you"
      onChange={vi.fn()}
    />,
  )
  expect(screen.getByRole('button', { name: 'Sorted for you' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
