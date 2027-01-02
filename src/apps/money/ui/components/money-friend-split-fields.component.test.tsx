import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { emptyFriendForm, type FriendBillForm } from '../../domain/money-friend-form.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyFriendSplitFields } from './money-friend-split-fields.component'
import { renderWithFriends } from './money-friends.fixture'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

/** The form as it was last changed. */
const onForm = vi.fn<(form: FriendBillForm) => void>()
const latest = () => onForm.mock.lastCall?.[0]

const Fields = () => {
  const { friends, groups } = useMoneyStore().data.friends
  const [form, setForm] = useState({ ...emptyFriendForm('mock-me'), total: '90' })
  return (
    <MoneyFriendSplitFields
      value={form}
      onChange={(next) => {
        onForm(next)
        setForm(next)
      }}
      friends={friends}
      groups={groups}
      typing={null}
      onTyping={vi.fn()}
      onNewFriend={vi.fn()}
    />
  )
}
const group = (name: string) => within(screen.getByRole('group', { name }))

describe('MoneyFriendSplitFields', () => {
  it('adds a whole group, then takes someone off', async () => {
    const user = userEvent.setup()
    await renderWithFriends(<Fields />)
    await user.click(screen.getByRole('button', { name: 'Add everyone in Dance crew' }))
    await user.click(group('Who’s in').getByRole('button', { name: 'Kit' }))
    expect(latest()?.present).toEqual(['mock-me', 'mock-friend-robin', 'mock-friend-sam'])
  })

  it('lets anyone who was in be the payer, and you even if you were not', async () => {
    const user = userEvent.setup()
    await renderWithFriends(<Fields />)
    await user.click(group('Who’s in').getByRole('button', { name: 'Robin' }))
    await user.click(group('Who paid').getByRole('button', { name: 'Robin' }))
    expect(latest()?.payer).toEqual({ kind: 'friend', id: 'mock-friend-robin' })
    await user.click(group('Who’s in').getByRole('button', { name: 'You' }))
    expect(group('Who paid').getByRole('button', { name: 'You' })).toBeInTheDocument()
    expect(group('Who paid').queryByRole('button', { name: 'Sam' })).not.toBeInTheDocument()
  })

  it('starts exact amounts from the even shares, and goes back', async () => {
    const user = userEvent.setup()
    await renderWithFriends(<Fields />)
    await user.click(group('Who’s in').getByRole('button', { name: 'Robin' }))
    await user.click(screen.getByRole('button', { name: 'Enter exact amounts' }))
    const field = screen.getByLabelText('Robin owes')
    expect(field).toHaveValue('45.00')
    await user.clear(field)
    await user.type(field, '30')
    expect(latest()?.exact).toEqual({ 'mock-friend-robin': '30' })
    await user.click(screen.getByRole('button', { name: 'Share evenly' }))
    expect(latest()?.exact).toBeNull()
  })
})
