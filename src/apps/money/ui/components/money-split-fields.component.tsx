'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { formatMoney } from '../../domain/money-amount.entity'
import type { MoneyCategory } from '../../domain/money-category.entity'
import {
  exactFrom,
  readSplit,
  sideNames,
  sliderFrom,
  startingSplit,
  type SplitDraft,
} from '../../domain/money-split-draft.entity'
import { stopsFor } from '../../domain/money-split-preset.entity'
import { formatPercent, percentFor, restOf } from '../../domain/money-split.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyExactSplit } from './money-exact-split.component'
import { MoneySplitSlider } from './money-split-slider.component'

type MoneySplitFieldsProps = {
  value: SplitDraft
  onChange: (split: SplitDraft) => void
  /** Null until a proper amount is typed. */
  amountCents: number | null
  paidBy: string
  /** The bill's category, to offer its usual split when this one differs. */
  category: MoneyCategory | null
}

/** How a bill is split: a slider with the saved splits, or both amounts typed exactly. */
export const MoneySplitFields = ({
  value,
  onChange,
  amountCents,
  paidBy,
  category,
}: MoneySplitFieldsProps) => {
  const { splitPresets } = useMoneyStore().data
  const { me, partner } = useMoneyNames()
  const other = partner?.name ?? 'the other person'
  const sides = sideNames(other, paidBy === me.id)
  const bill = { paidBy, meId: me.id }
  const usual = startingSplit(category, me.id)
  const usualPercent = percentFor(category?.split ?? null, me.id)
  const isUsual = value.kind === 'percent' && value.mine === usualPercent

  /** What each side comes to: amounts, or percentages while there is no amount yet. */
  const textsFor = (mine: number) => {
    const reading =
      amountCents !== null && amountCents > 0 ? readSplit(value, { amountCents, ...bill }) : null
    if (!reading?.ok || amountCents === null) {
      return { mine: formatPercent(mine), theirs: formatPercent(restOf(mine)) }
    }
    return {
      mine: formatMoney(reading.mineCents, { exact: true }),
      theirs: formatMoney(amountCents - reading.mineCents, { exact: true }),
    }
  }

  // A bill may have a split that is not a stop any more; it can be gone back to until the form closes.
  const [opened] = useState(value)
  const presets =
    opened.kind === 'percent'
      ? [...splitPresets, { id: 'opened', personId: me.id, percent: opened.mine }]
      : splitPresets

  const slider = (mine: number) => {
    const texts = textsFor(mine)
    return (
      <MoneySplitSlider
        mine={mine}
        stops={stopsFor(presets, me.id, mine)}
        partnerName={other}
        left={{ name: sides.mine, text: texts.mine }}
        right={{ name: sides.theirs, text: texts.theirs }}
        onChange={(next) => onChange({ kind: 'percent', mine: next })}
      />
    )
  }

  const link = (label: string, next: () => SplitDraft) => (
    <Button
      type="button"
      variant="ghost"
      className="self-start px-0 text-sm text-(--app-link) hover:bg-transparent"
      onClick={() => onChange(next())}
    >
      {label}
    </Button>
  )

  return (
    <div role="group" aria-label="How it is split" className="flex flex-col gap-1.5">
      <span className="type-caption">Split</span>
      {value.kind === 'percent' ? (
        <>
          {slider(value.mine)}
          {link('Enter exact amounts', () => exactFrom(value, { amountCents, ...bill }))}
        </>
      ) : (
        <>
          <MoneyExactSplit
            value={value}
            onChange={onChange}
            amountCents={amountCents}
            sides={sides}
            names={{ mine: me.name, theirs: other }}
          />
          {link('Use the slider', () => sliderFrom(value, amountCents, stopsFor(presets, me.id)))}
        </>
      )}
      {category &&
        !isUsual &&
        link(
          `Use ${category.name}'s usual split: you ${formatPercent(usualPercent)}, ${other} ${formatPercent(restOf(usualPercent))}`,
          () => usual,
        )}
    </div>
  )
}
