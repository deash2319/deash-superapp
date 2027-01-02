import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Friend } from '../../domain/money-friend.entity'
import { isSecondOneMeant, MoneyNewFriend } from './money-new-friend.component'

const mei: Friend = {
  id: 'mei',
  name: 'Mei',
  colour: 0,
  paynowName: null,
  isRemoved: false,
  createdAt: new Date(2026, 11, 1),
}
const onAdd = vi.fn()

const Field = () => {
  const [typing, setTyping] = useState<string | null>(null)
  return (
    <form aria-label="bill" onSubmit={() => expect.unreachable('the form around it was sent')}>
      <MoneyNewFriend
        friends={[mei]}
        label="New"
        typing={typing}
        onTyping={setTyping}
        onAdd={onAdd}
      />
    </form>
  )
}

beforeEach(() => vi.clearAllMocks())

describe('MoneyNewFriend', () => {
  it('turns into a name field, and adds with Enter', async () => {
    const user = userEvent.setup()
    render(<Field />)
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.type(screen.getByLabelText('Friend’s name'), ' Kai {Enter}')
    expect(onAdd).toHaveBeenCalledWith({ id: expect.any(String), name: 'Kai' })
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument()
  })

  it('asks before a second friend of the same name', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    render(<Field />)
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'mei')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(confirm).toHaveBeenCalledWith('There is already a mei. Save another one?')
    expect(onAdd).not.toHaveBeenCalled()
    confirm.mockReturnValueOnce(true)
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })

  it('refuses a name that is too long, and closes when left empty', async () => {
    const user = userEvent.setup()
    render(<Field />)
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.type(screen.getByLabelText('Friend’s name'), 'x'.repeat(41))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at most 40')
    expect(onAdd).not.toHaveBeenCalled()
  })
})

describe('isSecondOneMeant', () => {
  it('asks nothing for a new name, or the friend’s own', () => {
    const confirm = vi.spyOn(window, 'confirm')
    expect(isSecondOneMeant([mei], 'Kai')).toBe(true)
    expect(isSecondOneMeant([mei], 'Mei', 'mei')).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
  })
})
