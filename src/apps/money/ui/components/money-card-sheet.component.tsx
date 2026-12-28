'use client'

import { ExternalLinkIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import {
  cardCheckStatus,
  cardExpiryState,
  type CardCheck,
} from '../../domain/money-card-check.entity'
import {
  daysBetween,
  monthKeyOf,
  monthName,
  monthYearLabel,
  partsOf,
  shortDayLabel,
} from '../../domain/money-card-date.entity'
import { CARD_REWARD_LABELS, type MoneyCard } from '../../domain/money-card.entity'
import type { MccRule } from '../../domain/money-mcc.entity'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneyCardCheckList, useCardOwnerLabel } from './money-card-check-list.component'
import { MoneyMccLists } from './money-mcc-lists.component'

type MoneyCardSheetProps = {
  card: MoneyCard | null
  rules: readonly MccRule[]
  checks: readonly CardCheck[]
  /** `YYYY-MM-DD`. */
  today: string
  onClose: () => void
  onEdit: (card: MoneyCard) => void
}

/** "Expires end of March 2028", or that it expired. */
export const expiryWords = (card: MoneyCard, today: string) => {
  if (!card.expiry) return 'No expiry date added'
  const month = monthYearLabel(monthKeyOf(card.expiry.year, card.expiry.month))
  return cardExpiryState(card, today) === 'expired'
    ? `Expired at the end of ${month}`
    : `Expires at the end of ${month}`
}

/** When the terms were last read, in words: "today", "12 days ago". */
export const termsCheckedWords = (checkedOn: string | null, today: string) => {
  if (!checkedOn) return 'Not checked yet'
  const days = daysBetween(checkedOn, today)
  if (days <= 0) return 'Checked today'
  if (days === 1) return 'Checked yesterday'
  return `Checked ${shortDayLabel(checkedOn, partsOf(today).year)}, ${days} days ago`
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col">
    <dt className="type-caption">{label}</dt>
    <dd>{value}</dd>
  </div>
)

/**
 * One card, for both of you: its checks with Done and Undo, its terms and its MCC lists. Its
 * holder can also edit or remove it; the other person sees it as it is.
 */
export const MoneyCardSheet = ({
  card,
  rules,
  checks,
  today,
  onClose,
  onEdit,
}: MoneyCardSheetProps) => {
  const { run } = useMoneyCards()
  const { me } = useMoneyNames()
  const ownerLabel = useCardOwnerLabel()
  const { isBusy, once } = useOneAtATime()
  const isMine = card?.ownerId === me.id

  const remove = async () => {
    if (!card) return
    const question = `Remove ${card.name}, with its MCC lists and checks, for both of you?`
    if (!window.confirm(question)) return
    const result = await once(() => run((app) => app.deleteCard(card.id), 'Card removed'))
    if (result?.ok) onClose()
  }

  return (
    <Sheet
      open={card !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={card ? ownerLabel(card) : 'Card'}
      description={
        isMine
          ? 'You can change this card.'
          : 'You can tick its checks off; only its holder changes it.'
      }
    >
      {card && (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Fact label="Bank" value={card.issuer ?? 'Not added'} />
            <Fact label="Rewards" value={CARD_REWARD_LABELS[card.rewardType]} />
            <Fact label="Expiry" value={expiryWords(card, today)} />
            <Fact
              label="Bill check"
              value={card.billCheckDay ? `Day ${card.billCheckDay} of each month` : 'Not set'}
            />
            <Fact
              label="Annual fee check"
              value={
                card.feeCheck
                  ? `${card.feeCheck.day} ${monthName(card.feeCheck.month)} each year`
                  : 'Not set'
              }
            />
          </dl>

          {(card.billCheckDay || card.feeCheck || card.expiry) && (
            <section aria-label="Checks" className="flex flex-col gap-2">
              <h3 className="font-medium">Checks</h3>
              <MoneyCardCheckList
                items={cardCheckStatus(card, checks, today)}
                cards={[card]}
                today={today}
                isOneCard
              />
            </section>
          )}

          <section aria-label="Terms" className="flex flex-col gap-1 text-sm">
            <h3 className="font-medium">Terms and conditions</h3>
            <p className="type-caption">{termsCheckedWords(card.terms.checkedOn, today)}</p>
            {card.terms.url && (
              <a
                href={card.terms.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-primary underline"
              >
                Open the bank&apos;s terms
                <ExternalLinkIcon aria-hidden className="size-4" />
              </a>
            )}
            {card.terms.notes && <p className="whitespace-pre-line">{card.terms.notes}</p>}
            {!card.terms.url && !card.terms.notes && <p>No terms added yet.</p>}
          </section>

          {card.notes && (
            <section aria-label="Notes" className="flex flex-col gap-1 text-sm">
              <h3 className="font-medium">Notes</h3>
              <p className="whitespace-pre-line">{card.notes}</p>
            </section>
          )}

          <MoneyMccLists
            card={card}
            rules={rules.filter((rule) => rule.cardId === card.id)}
            canEdit={isMine}
          />

          {isMine && (
            <div className="flex flex-col gap-2">
              <Button variant="secondary" size="block" onClick={() => onEdit(card)}>
                Edit card
              </Button>
              <Button
                variant="ghost"
                className="text-destructive"
                disabled={isBusy}
                onClick={remove}
              >
                Remove card
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
