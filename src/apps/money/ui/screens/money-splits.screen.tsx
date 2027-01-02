'use client'

import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { presetsInOrder, splitName } from '../../domain/money-split-preset.entity'
import { EVEN_PERCENT, percentFor } from '../../domain/money-split.entity'
import { MAX_SPLIT_PRESETS } from '../../domain/money.constants'
import { MoneyPageHeader } from '../components/money-page-header.component'
import {
  MoneySplitPresetSheet,
  type SplitPresetTarget,
} from '../components/money-split-preset-sheet.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

/** The slider in miniature: my part, then the other's. */
const SplitBar = ({ mine }: { mine: number }) => (
  <span aria-hidden className="flex h-2 w-16 shrink-0 gap-0.5 overflow-hidden rounded-full">
    {mine > 0 && <span className="bg-primary" style={{ width: `${mine}%` }} />}
    {mine < 100 && <span className="flex-1 bg-secondary" />}
  </span>
)

/** The stops on the split slider: look through them, add one, change one or take one off. */
export const MoneySplitsScreen = () => {
  const { data } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const [target, setTarget] = useState<SplitPresetTarget | null>(null)
  const presets = presetsInOrder(data.splitPresets, me.id)
  const header = (
    <MoneyPageHeader title="Splits" back={{ href: '/money/settings', label: 'Settings' }} />
  )
  if (!partner) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="text-sm">Once your partner joins, you can set how your bills split.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      {header}
      <p className="text-sm text-muted-foreground">
        The stops on the slider. You and {partner.name} share these. Changing one never changes a
        saved bill.
      </p>
      <Card as="ul" aria-label="Splits" className="divide-y border">
        {presets.map((preset) => {
          const mine = percentFor(preset, me.id)
          return (
            <li key={preset.id}>
              <button
                type="button"
                onClick={() => setTarget({ preset })}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-accent active:bg-accent"
              >
                <span className="min-w-0 flex-1 truncate">
                  {splitName(mine, partner.name)}
                  {mine === EVEN_PERCENT && ' starts here'}
                </span>
                <SplitBar mine={mine} />
                <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          )
        })}
      </Card>
      {presets.length < MAX_SPLIT_PRESETS && (
        <Button variant="secondary" size="block" onClick={() => setTarget({ preset: null })}>
          <PlusIcon aria-hidden />
          Add a split
        </Button>
      )}
      <MoneySplitPresetSheet
        target={target}
        partnerName={partner.name}
        onClose={() => setTarget(null)}
      />
    </div>
  )
}
