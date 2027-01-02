import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyViewToggle } from './money-view-toggle.component'

it('offers the three views and marks the one that is on', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<MoneyViewToggle value="day" onChange={onChange} />)
  const buttons = screen.getAllByRole('button')
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
    'By day',
    'By category',
    'In bubbles',
  ])
  expect(screen.getByRole('button', { pressed: true })).toHaveAccessibleName('By day')
  await user.click(screen.getByRole('button', { name: 'In bubbles' }))
  expect(onChange).toHaveBeenCalledWith('bubbles')
})
