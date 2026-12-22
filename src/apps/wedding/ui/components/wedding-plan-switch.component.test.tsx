import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingPlanSwitch } from './wedding-plan-switch.component'

it('shows the plan pressed and moves to another with one tap', () => {
  const onChange = vi.fn()
  render(<WeddingPlanSwitch label="Ana" plan="maybe" onChange={onChange} />)
  const group = screen.getByRole('group', { name: 'Dinner plan for Ana' })
  expect(within(group).getByRole('button', { name: 'Waitlist' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  fireEvent.click(within(group).getByRole('button', { name: 'Waitlist' }))
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.click(within(group).getByRole('button', { name: 'Dinner' }))
  expect(onChange).toHaveBeenCalledWith('in')
  fireEvent.click(within(group).getByRole('button', { name: 'Church' }))
  expect(onChange).toHaveBeenCalledWith('out')
})
