import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyWhoPaid } from './money-who-paid.component'

it('shows who paid, and picks someone else', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  const people = [
    { id: 'me', name: 'You' },
    { id: 'ash', name: 'Ash' },
  ]
  render(<MoneyWhoPaid people={people} value="me" onChange={onChange} />)
  const group = within(screen.getByRole('group', { name: 'Who paid' }))
  expect(group.getByRole('button', { name: 'You' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(group.getByRole('button', { name: 'Ash' }))
  expect(onChange).toHaveBeenCalledWith('ash')
})
