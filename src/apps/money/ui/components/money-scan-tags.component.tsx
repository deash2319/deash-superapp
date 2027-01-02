'use client'

import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { formatMoney, toCents } from '../../domain/money-amount.entity'
import { withHad, type ScanForm, type ScanReading } from '../../domain/money-scan-form.entity'
import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { MoneyPersonAvatar } from './money-person-avatar.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

/** What someone's share of a receipt means, from your side. */
export const shareWords = (person: BillPerson, payer: BillPerson | undefined) => {
  if (!payer || person.id === payer.id) return person.isMe ? 'Your share' : `${person.name}’s share`
  const to = payer.isMe ? 'you' : payer.name
  if (person.isMe) return `You owe ${to}`
  // Nobody keeps track of what friends owe each other.
  const isBetweenFriends = person.kind === 'friend' && payer.kind === 'friend'
  return isBetweenFriends ? `${person.name} pays ${to} directly` : `${person.name} owes ${to}`
}

type MoneyScanTagsProps = {
  form: ScanForm
  onChange: (form: ScanForm) => void
  people: readonly BillPerson[]
  reading: ScanReading
}

/** Who had what: everyone is on every item until they are tapped off. */
export const MoneyScanTags = ({ form, onChange, people, reading }: MoneyScanTagsProps) => {
  const there = people.filter(({ id }) => form.present.includes(id))
  const payer = people.find(({ id }) => id === form.payer.id)
  return (
    <div className="flex flex-col gap-4">
      <p className="type-caption">Tap someone to take them off an item, or to put them back.</p>
      <Card as="section" aria-label="Items" isDense className="px-4">
        <ul className="divide-y">
          {form.lines
            .filter(({ name, amount }) => name.trim() !== '' || amount.trim() !== '')
            .map(({ id, name, amount, had }) => (
              <li key={id} className="flex flex-col gap-1 py-3">
                <p className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{name}</span>
                  <span className="font-semibold">{exact(toCents(amount) ?? 0)}</span>
                </p>
                <div role="group" aria-label={`Who had ${name}`} className="-ml-1.5 flex flex-wrap">
                  {there.map((person) => {
                    const isOn = had.includes(person.id)
                    return (
                      <button
                        key={person.id}
                        type="button"
                        aria-pressed={isOn}
                        aria-label={person.name}
                        onClick={() => onChange(withHad(form, id, person.id))}
                        className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <MoneyPersonAvatar
                          person={person}
                          className={cn('size-8', !isOn && 'opacity-25 grayscale')}
                        />
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
        </ul>
      </Card>

      <section
        aria-label="What each person had"
        className="flex flex-col gap-2 rounded-lg bg-secondary p-4 text-secondary-foreground"
      >
        {reading.ok ? (
          <>
            <ul className="flex flex-col gap-2">
              {there.map((person) => (
                <li key={person.id} className="flex items-center gap-3">
                  <MoneyPersonAvatar person={person} className="size-8 ring-1 ring-border" />
                  <span className="min-w-0 flex-1 truncate">{shareWords(person, payer)}</span>
                  <span className="font-semibold">{exact(reading.shares.get(person.id) ?? 0)}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between gap-3 border-t border-input pt-2 font-semibold">
              Total <span>{exact(reading.totalCents)}</span>
            </p>
          </>
        ) : (
          <p role="status">{reading.message}</p>
        )}
      </section>
    </div>
  )
}
