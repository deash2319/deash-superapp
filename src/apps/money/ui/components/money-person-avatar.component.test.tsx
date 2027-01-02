import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyPersonAvatar } from './money-person-avatar.component'

it('draws you, your partner and a friend each their own way', () => {
  const person = { kind: 'member' as const, id: 'me', name: 'You', fullName: 'Deon', isMe: true }
  const you = render(<MoneyPersonAvatar person={{ ...person, colour: null }} />)
  expect(you.container).toHaveTextContent('D')
  expect(you.container.firstElementChild).toHaveClass('bg-primary')
  const ash = { ...person, id: 'ash', name: 'Ash', fullName: 'Ash', colour: null, isMe: false }
  const partner = render(<MoneyPersonAvatar person={ash} />)
  expect(partner.container.firstElementChild).toHaveClass('bg-secondary')
  const mei = { ...ash, kind: 'friend' as const, id: 'mei', fullName: 'Mei', colour: 2 }
  const friend = render(<MoneyPersonAvatar person={mei} className="size-10" />)
  expect(friend.container.firstElementChild).toHaveClass('bg-(--money-friend-2)', 'size-10')
})
