'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import { Input } from '@/lib/ui/input'
import { mccName, mccVerdict, parseMcc, type MccRule } from '../../domain/money-mcc.entity'
import { VERDICT_WORDS } from './money-mcc-verdict-words'

type MoneyQuickCardCheckProps = {
  cards: readonly { id: string; label: string }[]
  rules: readonly MccRule[]
}

/** The Cards tab's "Does a card earn here?", short enough for the hub: a code in, a word per card. */
export const MoneyQuickCardCheck = ({ cards, rules }: MoneyQuickCardCheckProps) => {
  const inputId = useId()
  const [typed, setTyped] = useState('')
  const code = parseMcc(typed)

  return (
    <HubWidgetCard title="Does a card earn here?">
      <div className="mt-2 flex items-center gap-3">
        <label htmlFor={inputId} className="sr-only">
          Merchant category code (MCC), four digits
        </label>
        <Input
          id={inputId}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          placeholder="MCC"
          value={typed}
          onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))}
          className="w-24 shrink-0 tabular-nums"
        />
        <p className="min-w-0 text-sm text-(--hub-muted)">
          {code === null
            ? 'Four digits, such as 5812'
            : (mccName(code) ?? 'Not a code we have a name for')}
        </p>
      </div>
      <div aria-live="polite" className="mt-3 flex flex-1 flex-col justify-end text-sm">
        {cards.length === 0 ? (
          <Link
            href="/money/cards"
            className="self-start rounded-md font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            Add your cards in Money
          </Link>
        ) : (
          code !== null && (
            <ul className="flex flex-col gap-1.5">
              {cards.map(({ id, label }) => {
                const { verdict } = mccVerdict(
                  rules.filter((rule) => rule.cardId === id),
                  code,
                )
                return (
                  <li key={id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{label}</span>
                    <span
                      className={
                        verdict === 'earns'
                          ? 'shrink-0 font-bold'
                          : verdict === 'excluded'
                            ? 'shrink-0 font-bold text-destructive'
                            : 'shrink-0 text-(--hub-muted)'
                      }
                    >
                      {VERDICT_WORDS[verdict]}
                    </span>
                  </li>
                )
              })}
            </ul>
          )
        )}
      </div>
    </HubWidgetCard>
  )
}
