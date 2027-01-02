import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { MoneyWhoWasThere } from './money-who-was-there.component'

it('taps people on and off, adds a group, and someone new', async () => {
  const user = userEvent.setup()
  const [onToggle, onAddGroup, onTyping] = [vi.fn(), vi.fn(), vi.fn()]
  const mei: BillPerson = {
    kind: 'friend',
    id: 'mei',
    name: 'Mei',
    fullName: 'Mei',
    colour: 1,
    isMe: false,
  }
  const group = { id: 'g', name: 'Crew', icon: '🎲', createdAt: new Date() }
  render(
    <MoneyWhoWasThere
      label="Who was there"
      people={[mei]}
      present={['mei']}
      onToggle={onToggle}
      groups={[
        { ...group, friendIds: ['mei'] },
        { ...group, id: 'empty', name: 'Empty', friendIds: [] },
      ]}
      onAddGroup={onAddGroup}
      friends={[]}
      newFriendLabel="Friend"
      typing={null}
      onTyping={onTyping}
      onNewFriend={vi.fn()}
    />,
  )
  expect(screen.getByRole('group', { name: 'Who was there' })).toBeInTheDocument()
  const chip = screen.getByRole('button', { name: 'Mei' })
  expect(chip).toHaveAttribute('aria-pressed', 'true')
  await user.click(chip)
  expect(onToggle).toHaveBeenCalledWith('mei')
  await user.click(screen.getByRole('button', { name: 'Add everyone in Crew' }))
  expect(onAddGroup).toHaveBeenCalledWith(['mei'])
  expect(screen.queryByRole('button', { name: 'Add everyone in Empty' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Friend' }))
  expect(onTyping).toHaveBeenCalledWith('')
})
