import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import type { Friend } from '../../domain/money-friend.entity'
import { MoneyStore } from '../components/money-store.component'
import { useBillPeople } from './use-money-bill-people.hook'

const wrapper = ({ children }: { children: ReactNode }) => (
  <MoneyStore start="sample" today={new Date(2026, 11, 20, 12)}>
    {children}
  </MoneyStore>
)

it('lists the two of you, then the friends', async () => {
  const mei = { id: 'mei', name: 'Mei', colour: 2 } as Friend
  const { result } = renderHook(() => useBillPeople([mei]), { wrapper })
  await waitFor(() => expect(result.current).not.toBeNull())
  expect(result.current).toMatchObject([
    { kind: 'member', name: 'You', isMe: true, colour: null },
    { kind: 'member', name: 'Ash', fullName: 'Ash', isMe: false },
    { kind: 'friend', id: 'mei', name: 'Mei', colour: 2 },
  ])
})
