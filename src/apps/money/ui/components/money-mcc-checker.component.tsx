'use client'

import { useId, useState } from 'react'
import { Input } from '@/lib/ui/input'
import type { MoneyCard } from '../../domain/money-card.entity'
import {
  formatMcc,
  formatMccRange,
  mccName,
  mccVerdict,
  parseMcc,
  type MccRule,
  type MccVerdict,
} from '../../domain/money-mcc.entity'
import { useCardOwnerLabel } from './money-card-check-list.component'

type MoneyMccCheckerProps = { cards: readonly MoneyCard[]; rules: readonly MccRule[] }

const VERDICT_WORDS: Record<MccVerdict['verdict'], string> = {
  earns: 'Earns',
  excluded: "Doesn't earn",
  'not-listed': 'Not on its lists',
}

/** The entries behind a verdict, as the bank's terms might read them. */
const matchWords = ({ matches, isOnBoth }: MccVerdict) => {
  const parts = matches.map((rule) =>
    rule.note ? `${formatMccRange(rule)} (${rule.note})` : formatMccRange(rule),
  )
  const listed = parts.length > 0 ? `Listed as ${parts.join(', ')}.` : ''
  return isOnBoth ? `${listed} It is on both lists, so check the bank's terms.` : listed
}

/**
 * "Does this card earn here?": type a shop's MCC and see, for every card, whether its whitelist
 * or blacklist covers it. A blacklist entry wins, since the bank pays nothing on it.
 */
export const MoneyMccChecker = ({ cards, rules }: MoneyMccCheckerProps) => {
  const inputId = useId()
  const [typed, setTyped] = useState('')
  const code = parseMcc(typed)
  const name = code === null ? null : mccName(code)
  const isPartial = typed.trim() !== '' && code === null

  return (
    <section aria-labelledby="money-mcc-checker" className="flex flex-col gap-2">
      <h2 id="money-mcc-checker" className="type-heading">
        Does a card earn here?
      </h2>
      <label htmlFor={inputId} className="type-caption">
        Merchant category code (MCC), four digits
      </label>
      <Input
        id={inputId}
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        placeholder="5812"
        value={typed}
        onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))}
      />
      {isPartial && <p className="type-caption">An MCC has four digits, such as 0742 or 5812.</p>}
      {code !== null && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="type-caption">
            {formatMcc(code)}
            {name ? `: ${name}` : ''}
          </p>
          {cards.length === 0 && <p className="type-caption">Add a card to check it.</p>}
          <ul className="flex flex-col divide-y rounded-lg bg-card">
            {cards.map((card) => (
              <MccResult
                key={card.id}
                card={card}
                verdict={mccVerdict(
                  rules.filter((rule) => rule.cardId === card.id),
                  code,
                )}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

const MccResult = ({ card, verdict }: { card: MoneyCard; verdict: MccVerdict }) => {
  const ownerLabel = useCardOwnerLabel()
  const details = matchWords(verdict)
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span>{ownerLabel(card)}</span>
        {details && <span className="type-caption">{details}</span>}
      </span>
      <span
        className={
          verdict.verdict === 'excluded'
            ? 'font-medium text-destructive'
            : verdict.verdict === 'earns'
              ? 'font-medium text-primary'
              : 'type-caption'
        }
      >
        {VERDICT_WORDS[verdict.verdict]}
      </span>
    </li>
  )
}
