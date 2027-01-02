'use client'

import { Input } from '@/lib/ui/input'
import { centsToInput } from '../../domain/money-amount.entity'
import { exactPair, type ExactSplit } from '../../domain/money-split-draft.entity'
import { MoneyAvatar } from './money-avatar.component'

type Pair = { mine: string; theirs: string }

type MoneyExactSplitProps = {
  value: ExactSplit
  onChange: (split: ExactSplit) => void
  /** Null until a proper amount is typed. */
  amountCents: number | null
  /** What each row is called. */
  sides: Pair
  names: Pair
}

/** Both shares as amounts. Typing one fills in the other, so they add up to the bill. */
export const MoneyExactSplit = ({
  value,
  onChange,
  amountCents,
  sides,
  names,
}: MoneyExactSplitProps) => {
  const { mineCents, theirsCents } = exactPair(value, amountCents)
  const rows = [
    { side: 'mine', cents: mineCents, tone: 'me' },
    { side: 'theirs', cents: theirsCents, tone: 'partner' },
  ] as const
  return (
    <div className="flex flex-col gap-2">
      {rows.map(({ side, cents, tone }) => (
        <label key={side} className="flex items-center gap-3">
          <MoneyAvatar name={names[side]} tone={tone} />
          <span className="min-w-0 flex-1 truncate">{sides[side]}</span>
          <Input
            aria-label={sides[side]}
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            className="w-32 text-right"
            value={side === value.typed ? value.value : cents === null ? '' : centsToInput(cents)}
            onChange={({ target }) => onChange({ kind: 'exact', typed: side, value: target.value })}
          />
        </label>
      ))}
    </div>
  )
}
