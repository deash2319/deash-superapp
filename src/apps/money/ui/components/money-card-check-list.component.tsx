'use client'

import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { checkWords, type CardCheckItem } from '../../domain/money-card-check.entity'
import { partsOf, shortDayLabel } from '../../domain/money-card-date.entity'
import { cardLabel, type MoneyCard } from '../../domain/money-card.entity'
import { toDayKey } from '../../domain/money-month.entity'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { useMoneyNames } from '../hooks/use-money-store.hook'

type MoneyCardCheckListProps = {
  items: readonly CardCheckItem[]
  cards: readonly MoneyCard[]
  /** `YYYY-MM-DD`. */
  today: string
  /** Leave out the card's name, inside that card's own sheet. */
  isOneCard?: boolean
}

/** "Your Everyday Cashback" or "Ash's Travel Miles". */
export const useCardOwnerLabel = () => {
  const { me, nameOf } = useMoneyNames()
  return (card: MoneyCard) =>
    card.ownerId === me.id
      ? `Your ${cardLabel(card)}`
      : `${nameOf(card.ownerId)}'s ${cardLabel(card)}`
}

/** When a check is due, or who ticked it off, in words. */
export const useCheckStatusWords = () => {
  const { nameOf } = useMoneyNames()
  return (item: CardCheckItem, today: string) => {
    const thisYear = partsOf(today).year
    if (item.done) {
      const doneOn = shortDayLabel(toDayKey(item.done.doneAt), thisYear)
      return `Done by ${nameOf(item.done.doneBy)} on ${doneOn}`
    }
    if (item.dueOn === today) return 'Due today'
    if (item.dueOn < today) return `Was due ${shortDayLabel(item.dueOn, thisYear)}, not done yet`
    return `Due ${shortDayLabel(item.dueOn, thisYear)}`
  }
}

/**
 * Checks with a button each: Done ticks one off for both of you, Undo takes a tick back.
 * Either of you can do either, on any card.
 */
export const MoneyCardCheckList = ({ items, cards, today, isOneCard }: MoneyCardCheckListProps) => {
  const { run } = useMoneyCards()
  const { isBusy, once } = useOneAtATime()
  const ownerLabel = useCardOwnerLabel()
  const statusWords = useCheckStatusWords()

  return (
    <Card isDense as="ul" className="flex flex-col divide-y">
      {items.map((item) => {
        const card = cards.find((candidate) => candidate.id === item.cardId)
        if (!card) return null
        const words = checkWords(item)
        const status = statusWords(item, today)
        const subtitle = isOneCard ? status : `${ownerLabel(card)} · ${status}`
        return (
          <li
            key={`${item.cardId}-${item.kind}-${item.period}`}
            className="flex items-center gap-3 px-4 py-3"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span>{words}</span>
              <span className="type-caption">{subtitle}</span>
            </span>
            {item.done ? (
              <Button
                variant="ghost"
                disabled={isBusy}
                aria-label={`Undo: ${words}`}
                onClick={() =>
                  once(() => {
                    const doneId = item.done?.id ?? ''
                    return run((app) => app.untickCardCheck(doneId), 'Marked as not done')
                  })
                }
              >
                Undo
              </Button>
            ) : (
              <Button
                variant="secondary"
                disabled={isBusy}
                aria-label={`Done: ${words}`}
                onClick={() =>
                  once(() =>
                    run(
                      (app) =>
                        app.tickCardCheck({
                          cardId: item.cardId,
                          kind: item.kind,
                          period: item.period,
                        }),
                      'Done',
                    ),
                  )
                }
              >
                Done
              </Button>
            )}
          </li>
        )
      })}
    </Card>
  )
}
