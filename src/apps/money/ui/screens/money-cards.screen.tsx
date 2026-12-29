'use client'

import { CreditCardIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { ListRow } from '@/lib/ui/list-row'
import { EmptyState, ErrorState, LoadingState } from '@/lib/ui/states'
import {
  cardExpiryState,
  openChecks,
  upcomingChecks,
  UPCOMING_DAYS,
} from '../../domain/money-card-check.entity'
import { cardLabel, type MoneyCard } from '../../domain/money-card.entity'
import { toDayKey } from '../../domain/money-month.entity'
import type { MoneyCards } from '../../server/money-cards.container'
import { MoneyCardCheckList } from '../components/money-card-check-list.component'
import {
  MoneyCardFormSheet,
  type CardFormTarget,
} from '../components/money-card-form-sheet.component'
import { expiryWords, MoneyCardSheet } from '../components/money-card-sheet.component'
import { MoneyMccChecker } from '../components/money-mcc-checker.component'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

/** One card in the list: its name, bank and expiry. */
const CardRow = ({
  card,
  today,
  onOpen,
}: {
  card: MoneyCard
  today: string
  onOpen: () => void
}) => {
  const state = cardExpiryState(card, today)
  const subtitle = [card.issuer, expiryWords(card, today)].filter(Boolean).join(' · ')
  return (
    <li>
      <ListRow
        asChild
        title={cardLabel(card)}
        subtitle={subtitle}
        trailing={
          state === 'expired' || state === 'expiring' ? (
            <span className={state === 'expired' ? 'text-sm text-destructive' : 'text-sm'}>
              {state === 'expired' ? 'Expired' : 'Expiring'}
            </span>
          ) : undefined
        }
      >
        <button type="button" onClick={onOpen} />
      </ListRow>
    </li>
  )
}

const CardsContent = ({ data }: { data: MoneyCards }) => {
  const { today: now } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const today = toDayKey(now)
  const [openId, setOpenId] = useState<string | null>(null)
  const [form, setForm] = useState<CardFormTarget>(null)
  const { cards, rules, checks } = data
  const open = cards.find((card) => card.id === openId) ?? null
  const toCheck = openChecks(cards, checks, today)
  const comingUp = upcomingChecks(cards, checks, today)
  const mine = cards.filter((card) => card.ownerId === me.id)
  const theirs = cards.filter((card) => card.ownerId !== me.id)

  const list = (owned: readonly MoneyCard[]) => (
    <Card isDense as="ul" className="flex flex-col divide-y overflow-hidden">
      {owned.map((card) => (
        <CardRow key={card.id} card={card} today={today} onOpen={() => setOpenId(card.id)} />
      ))}
    </Card>
  )

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">Cards</h1>
        <p className="type-caption">
          {partner
            ? `You and ${partner.name} both see every card. Only a card's holder changes it.`
            : 'Your cards, their checks and which codes earn.'}
        </p>
      </header>

      {cards.length === 0 ? (
        <EmptyState
          icon={<CreditCardIcon aria-hidden />}
          title="No cards yet"
          message="Add a card to keep track of its bill, its annual fee, its expiry and which codes earn."
        />
      ) : (
        <>
          <section aria-labelledby="money-cards-to-check" className="flex flex-col gap-2">
            <h2 id="money-cards-to-check" className="type-heading">
              To check
            </h2>
            {toCheck.length === 0 ? (
              <p className="type-caption">Nothing to check right now.</p>
            ) : (
              <MoneyCardCheckList items={toCheck} cards={cards} today={today} />
            )}
          </section>

          {comingUp.length > 0 && (
            <section aria-labelledby="money-cards-coming-up" className="flex flex-col gap-2">
              <h2 id="money-cards-coming-up" className="type-heading">
                Coming up
              </h2>
              <p className="type-caption">The next {UPCOMING_DAYS} days. Done early counts too.</p>
              <MoneyCardCheckList items={comingUp} cards={cards} today={today} />
            </section>
          )}

          <MoneyMccChecker cards={cards} rules={rules} />

          <section aria-labelledby="money-cards-mine" className="flex flex-col gap-2">
            <h2 id="money-cards-mine" className="type-heading">
              Your cards
            </h2>
            {mine.length === 0 ? <p className="type-caption">None yet.</p> : list(mine)}
          </section>

          {theirs.length > 0 && (
            <section aria-labelledby="money-cards-theirs" className="flex flex-col gap-2">
              <h2 id="money-cards-theirs" className="type-heading">
                {partner ? `${partner.name}'s cards` : 'Other cards'}
              </h2>
              {list(theirs)}
            </section>
          )}
        </>
      )}

      <Button size="block" onClick={() => setForm('new')}>
        <PlusIcon aria-hidden />
        Add a card
      </Button>

      <MoneyCardSheet
        card={open}
        rules={rules}
        checks={checks}
        today={today}
        onClose={() => setOpenId(null)}
        onEdit={(card) => {
          setOpenId(null)
          setForm(card)
        }}
      />
      <MoneyCardFormSheet
        target={form}
        onClose={() => setForm(null)}
        onSaved={(card) => setOpenId(card.id)}
      />
    </div>
  )
}

/**
 * Cards: both of your cards, the checks they ask for (the bill, the annual fee, a new card before
 * expiry), and whether a card earns on a shop's MCC.
 */
export const MoneyCardsScreen = () => {
  const { state, load } = useMoneyCards()
  if (state.status === 'failed') {
    return (
      <ErrorState
        message="Cards could not load. Check your connection and try again."
        onRetry={load}
      />
    )
  }
  if (state.status !== 'ready') return <LoadingState />
  return <CardsContent data={state.data} />
}
