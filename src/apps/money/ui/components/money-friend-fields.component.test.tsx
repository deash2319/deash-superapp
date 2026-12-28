import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { FriendForm } from '../../domain/money-friend-draft.entity'
import { MoneyFriendFields, newFriendRow } from './money-friend-fields.component'

const Fields = ({ start }: { start: FriendForm }) => {
  const [form, setForm] = useState(start)
  return <MoneyFriendFields value={form} onChange={setForm} />
}

const person = (index: number) => within(screen.getByRole('group', { name: `Person ${index}` }))

describe('MoneyFriendFields', () => {
  it('shares the total between everyone added, until an amount is typed', async () => {
    const user = userEvent.setup()
    render(<Fields start={{ total: '100', isEven: true, rows: [newFriendRow()] }} />)
    expect(person(1).getByLabelText('Owes')).toHaveValue('100.00')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    expect(person(1).getByLabelText('Owes')).toHaveValue('33.34')
    expect(person(3).getByLabelText('Owes')).toHaveValue('33.33')

    await user.clear(person(1).getByLabelText('Owes'))
    await user.type(person(1).getByLabelText('Owes'), '50')
    expect(person(2).getByLabelText('Owes')).toHaveValue('33.33')
    expect(screen.getByRole('status')).toHaveTextContent('Adds up to $116.66, not $100.00.')

    await user.click(screen.getByRole('button', { name: 'Share evenly' }))
    expect(person(1).getByLabelText('Owes')).toHaveValue('33.34')
    expect(screen.getByRole('status')).toHaveTextContent('Adds up to $100.00.')
  })

  it('asks before removing someone who has paid, and shows their payment as fixed', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const robin = { ...newFriendRow(), name: 'Robin', owes: '30', paidBefore: 1000 }
    const sam = { ...newFriendRow(), name: 'Sam', owes: '30', paidBefore: 0 }
    render(<Fields start={{ total: '60', isEven: false, rows: [robin, sam] }} />)
    expect(screen.getByText('Paid $10.00 so far')).toBeInTheDocument()
    expect(screen.queryByLabelText('Paid already')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove Robin' }))
    expect(confirm).toHaveBeenCalledWith('Remove Robin? They have paid $10.00.')
    expect(screen.getAllByRole('group', { name: /^Person/ })).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Remove Sam' }))
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('group', { name: /^Person/ })).toHaveLength(1)
  })
})
