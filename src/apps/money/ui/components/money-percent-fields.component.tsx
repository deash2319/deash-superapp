'use client'

import { Input } from '@/lib/ui/input'
import { restOf, toPercent } from '../../domain/money-split.entity'
import { MoneyField } from './money-form.component'

/** Both percentages as typed. They always add up to 100, or one is empty while the other is not a percentage yet. */
export type PercentPair = { mine: string; theirs: string }

export const pairFrom = (minePercent: number): PercentPair => ({
  mine: String(minePercent),
  theirs: String(restOf(minePercent)),
})

const restText = (text: string) => {
  const percent = toPercent(text)
  return percent === null ? '' : String(restOf(percent))
}

type MoneyPercentFieldsProps = {
  partnerName: string
  value: PercentPair
  onChange: (pair: PercentPair) => void
}

/** Who covers how much of a bill. Typing one side fills in the other, so they add up to 100. */
export const MoneyPercentFields = ({ partnerName, value, onChange }: MoneyPercentFieldsProps) => (
  <div className="flex gap-3">
    <MoneyField label="You cover (%)">
      <Input
        inputMode="decimal"
        autoComplete="off"
        value={value.mine}
        onChange={({ target }) => onChange({ mine: target.value, theirs: restText(target.value) })}
      />
    </MoneyField>
    <MoneyField label={`${partnerName} covers (%)`}>
      <Input
        inputMode="decimal"
        autoComplete="off"
        value={value.theirs}
        onChange={({ target }) => onChange({ mine: restText(target.value), theirs: target.value })}
      />
    </MoneyField>
  </div>
)
