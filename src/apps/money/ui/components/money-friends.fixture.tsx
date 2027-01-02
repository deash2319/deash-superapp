import { render, screen, type RenderResult } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer, type MoneyContainer } from '../../server/money.container'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyStore } from './money-store.component'

/** The day the sample is opened on in the friends tests. */
export const friendsToday = new Date(2026, 11, 20, 12)

type Options = {
  app?: MoneyContainer
  /** False for someone who has no partner in the household yet. */
  hasPartner?: boolean
}

/** Shows something with the sample data around it, and gives the data's use cases to look into. */
export const renderWithFriends = async (
  children: ReactNode,
  { app = createMockMoneyContainer('sample', friendsToday), hasPartner = true }: Options = {},
): Promise<RenderResult & { app: MoneyContainer; read: () => ReturnType<typeof readFriends> }> => {
  const view = render(
    <MoneyStore
      start="sample"
      today={friendsToday}
      actions={{
        ...app,
        getOverview: async ({ month }) => {
          const overview = await app.getOverview({ month, today: friendsToday })
          const { people } = overview
          return { ...overview, people: { ...people, partner: hasPartner ? people.partner : null } }
        },
      }}
    >
      <p>ready</p>
      {children}
    </MoneyStore>,
  )
  await screen.findByText('ready')
  return { ...view, app, read: () => readFriends(app) }
}

/** The friends as they are saved now. */
export const readFriends = async (app: MoneyContainer) =>
  (await app.getOverview({ month: '2026-12', today: friendsToday })).friends

type AccountOfProps = {
  name: string
  /** With the other of you instead of you. */
  isPartners?: boolean
  children: (account: FriendAccount) => ReactNode
}

/** Hands a sample friend's account to what is being tested, newest first after every change. */
export const AccountOf = ({ name, isPartners = false, children }: AccountOfProps) => {
  const { accounts, partnerAccounts } = useMoneyStore().data.friends
  const account = (isPartners ? partnerAccounts : accounts).find(
    ({ friend }) => friend.name === name,
  )
  return account ? children(account) : null
}

/** Presses the button of the last message, which is only recorded where `toast` is a mock. */
export const pressUndo = () => {
  const { action } = vi.mocked(toast).mock.lastCall?.[1] ?? {}
  if (!action || typeof action !== 'object' || !('onClick' in action)) throw new Error('no Undo')
  action.onClick({} as Parameters<typeof action.onClick>[0])
}
