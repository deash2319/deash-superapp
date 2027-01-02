import { expect, it } from 'vitest'
import type { Friend } from './money-friend.entity'
import { friendsFromTyped } from './money-typed-friend.entity'

const now = new Date(2026, 11, 12)
const mei: Friend = {
  id: 'mei',
  name: 'Mei',
  colour: 0,
  paynowName: null,
  isRemoved: false,
  createdAt: now,
}

it('makes a friend of each typed name, each in a colour of their own', () => {
  const added = friendsFromTyped(
    [
      { id: 'mei', name: 'Mei' },
      { id: 'kai', name: '  Kai ' },
      { id: 'jun', name: 'Jun' },
    ],
    [mei],
    now,
  )
  expect(added).toMatchObject([
    { id: 'kai', name: 'Kai', colour: 1, createdAt: now },
    { id: 'jun', name: 'Jun', colour: 2 },
  ])
})

it('refuses them all when one name can’t be used', () => {
  const typed = [
    { id: 'kai', name: 'Kai' },
    { id: 'x', name: ' ' },
  ]
  expect(friendsFromTyped(typed, [], now)).toBeNull()
})
