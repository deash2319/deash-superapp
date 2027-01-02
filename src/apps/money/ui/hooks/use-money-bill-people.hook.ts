import type { BillPayer, Friend } from '../../domain/money-friend.entity'
import { useMoneyNames } from './use-money-store.hook'

/** Someone who can be on a bill, with what it takes to draw them. */
export type BillPerson = BillPayer & {
  /** "You" for the person signed in. */
  name: string
  /** The name their letter comes from, which for you is your own. */
  fullName: string
  /** A friend's own colour; the two of you have the app's. */
  colour: number | null
  isMe: boolean
}

/** Everyone who can be on a bill: the two of you, then the friends given. */
export const useBillPeople = (friends: readonly Friend[]): BillPerson[] => {
  const { me, partner } = useMoneyNames()
  const member = (id: string, name: string, fullName: string): BillPerson => ({
    kind: 'member',
    id,
    name,
    fullName,
    colour: null,
    isMe: id === me.id,
  })
  return [
    member(me.id, 'You', me.name),
    ...(partner ? [member(partner.id, partner.name, partner.name)] : []),
    ...friends.map(({ id, name, colour }): BillPerson => ({
      kind: 'friend',
      id,
      name,
      fullName: name,
      colour,
      isMe: false,
    })),
  ]
}
