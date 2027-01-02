'use client'

import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { formatMoney, sumCents } from '../../domain/money-amount.entity'
import type { ScanBills } from '../../server/money.container'
import { useBillPeople, type BillPerson } from '../hooks/use-money-bill-people.hook'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'
import { focusHeading } from './money-page-header.component'
import { MoneyPersonAvatar } from './money-person-avatar.component'

type PartProps = {
  href: string
  title: string
  cents: number
  words: string
  /** Whoever owes it. */
  owing: readonly BillPerson[]
}

const Part = ({ href, title, cents, words, owing }: PartProps) => (
  <Card
    as={Link}
    href={href}
    className="flex flex-col gap-1 p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
  >
    <span className="flex items-center gap-2 font-semibold">
      {title} <span className="ml-auto">{formatMoney(cents, { exact: true })}</span>
      <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </span>{' '}
    <span className="flex items-center justify-between gap-3">
      <span className="min-w-0 type-caption">{words}</span>
      <span className="flex shrink-0 -space-x-2">
        {owing.slice(0, 5).map((person) => (
          <MoneyPersonAvatar key={person.id} person={person} className="size-7 ring-2 ring-card" />
        ))}
      </span>
    </span>
  </Card>
)

type MoneyScanSavedProps = { description: string; bills: ScanBills; onAgain: () => void }

/** Where each part of a saved receipt went, with the way there. */
export const MoneyScanSaved = ({ description, bills, onAgain }: MoneyScanSavedProps) => {
  const { data } = useMoneyStore()
  const people = useBillPeople(data.friends.friends)
  const { expense, bill } = bills
  const nameOf = (id: string) => {
    const person = people.find((each) => each.id === id)
    return person?.isMe ? 'you' : (person?.name ?? 'someone')
  }
  const owingIds = bill?.shares.map(({ friendId, memberId }) =>
    bill.payer.kind === 'friend' ? memberId : friendId,
  )
  const owing = people.filter(({ id }) => owingIds?.includes(id))
  const other = people.find(({ id, kind }) => expense && kind === 'member' && id !== expense.paidBy)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col items-center gap-4 py-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <CheckIcon aria-hidden className="size-8" />
        </span>
        <h1 ref={focusHeading} tabIndex={-1} className="type-title break-words outline-none">
          {description} saved
        </h1>
      </header>
      {expense && other && (
        <Part
          href={MONEY_PATHS.record}
          title="Us"
          cents={expense.otherOwesCents}
          words={`Added to what ${nameOf(other.id)} ${other.isMe ? 'owe' : 'owes'} ${nameOf(expense.paidBy)}`}
          owing={[other]}
        />
      )}
      {bill && (
        <Part
          href={MONEY_PATHS.friends}
          title="Friends"
          cents={sumCents(bill.shares.map(({ owesCents }) => owesCents))}
          words={
            bill.payer.kind === 'friend'
              ? `Added to what ${owing.map(({ id }) => nameOf(id)).join(' and ')} ${owing.length === 1 && !owing[0]?.isMe ? 'owes' : 'owe'} ${nameOf(bill.payer.id)}`
              : `Added to what friends owe ${nameOf(bill.payer.id)}`
          }
          owing={owing}
        />
      )}
      <Button variant="secondary" size="block" onClick={onAgain}>
        Scan another
      </Button>
    </div>
  )
}
