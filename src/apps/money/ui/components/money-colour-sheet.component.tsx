'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { ACCENTS, accentName, type Accent } from '../../domain/money-accent.entity'
import { MoneyColourDot } from './money-colour-dot.component'

type PickerProps = {
  current: Accent
  partnerName: string
  onPick: (accent: Accent) => void
  onClose: () => void
}

/** A bit of Money in the colour, made up, so it can be judged before it is used. */
const ColourSample = ({ accent, partnerName }: { accent: Accent; partnerName: string }) => (
  <div
    aria-hidden
    data-testid="colour-sample"
    data-money-sample={accent}
    className="flex flex-col gap-3 rounded-xl bg-background p-3 text-foreground"
  >
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm text-muted-foreground">{partnerName} owes you</span>
        <span className="text-2xl font-bold">$54.50</span>
      </span>
      <span className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground">
        Settle up
      </span>
    </div>
    <div className="flex gap-1 text-xs">
      <span className="flex w-3/5 flex-col rounded-lg bg-primary px-3 py-2 text-primary-foreground">
        Your share
        <span className="text-base font-bold">$78.00</span>
      </span>
      <span className="flex flex-1 flex-col items-end rounded-lg bg-secondary px-3 py-2 text-secondary-foreground">
        <span className="max-w-full truncate">{partnerName} owes you</span>
        <span className="text-base font-bold">$42.00</span>
      </span>
    </div>
  </div>
)

const ColourPicker = ({ current, partnerName, onPick, onClose }: PickerProps) => {
  const [accent, setAccent] = useState(current)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onPick(accent)
        onClose()
      }}
    >
      <fieldset className="grid grid-cols-4 gap-y-2">
        <legend className="sr-only">Colour</legend>
        {ACCENTS.map(({ key, name }) => (
          <label
            key={key}
            className="flex min-h-11 cursor-pointer flex-col items-center gap-1 rounded-lg py-1 text-xs has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="accent"
              value={key}
              checked={key === accent}
              onChange={() => setAccent(key)}
              className="peer sr-only"
            />
            <span className="rounded-full border-2 border-transparent p-0.5 peer-checked:border-foreground">
              <MoneyColourDot accent={key} className="size-9" />
            </span>
            <span className="peer-checked:font-bold">{name}</span>
          </label>
        ))}
      </fieldset>
      <ColourSample accent={accent} partnerName={partnerName} />
      <Button type="submit" size="block">
        Use {accentName(accent)}
      </Button>
    </form>
  )
}

type MoneyColourSheetProps = PickerProps & { title: string; isOpen: boolean }

/** Picks the colour of one part of Money. Dark is worked out from the same pick. */
export const MoneyColourSheet = ({ title, isOpen, ...picker }: MoneyColourSheetProps) => (
  <Sheet open={isOpen} onOpenChange={(open) => !open && picker.onClose()} title={title}>
    {isOpen && <ColourPicker {...picker} />}
  </Sheet>
)
