import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyCategoryChip } from './money-category-chip.component'

it('is named by its words alone, and can be pressed', async () => {
  const user = userEvent.setup()
  const onClick = vi.fn()
  render(
    <MoneyCategoryChip icon="🍜" aria-pressed onClick={onClick}>
      Ramen
    </MoneyCategoryChip>,
  )
  const chip = screen.getByRole('button', { name: 'Ramen', pressed: true })
  expect(chip).toHaveTextContent('🍜')
  await user.click(chip)
  expect(onClick).toHaveBeenCalledOnce()
})
