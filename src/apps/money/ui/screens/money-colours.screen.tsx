'use client'

import { ChevronRightIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Card } from '@/lib/ui/card'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { cn } from '@/lib/utils'
import {
  ACCENT_PARTS,
  ACCENT_SETS,
  accentName,
  changesTo,
  colourOf,
  setShown,
  type AccentPart,
  type Accents,
} from '../../domain/money-accent.entity'
import { MoneyColourDot } from '../components/money-colour-dot.component'
import { MoneyColourSheet } from '../components/money-colour-sheet.component'
import { MoneyPageHeader } from '../components/money-page-header.component'
import { useMoneyColours } from '../hooks/use-money-colours.hook'
import { useMoneyNames } from '../hooks/use-money-store.hook'

/** What each part is called where people see it. */
const PART_NAMES: Record<AccentPart, string> = {
  mine: 'Mine, Settings',
  record: 'Record',
  scan: 'Scan',
  cards: 'Cards',
}

/** A colour for each part of Money, or a ready-made set. Each person has their own. */
export const MoneyColoursScreen = () => {
  const { accents, choose } = useMoneyColours()
  const { partner } = useMoneyNames()
  const [part, setPart] = useState<AccentPart | null>(null)
  const shown = setShown(accents)

  const latest = useRef(shown)
  useEffect(() => {
    latest.current = shown
  }, [shown])

  const pickSet = (name: string, next: Accents) => {
    choose(changesTo(next))
    toastWithUndo(`Colours changed to ${name}`, () => {
      // Not once a part was picked after it: that pick would be lost.
      if (latest.current === name) choose(changesTo(accents))
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <MoneyPageHeader title="Colours" back={{ href: '/money/settings', label: 'Settings' }} />
      <p className="text-sm text-muted-foreground">
        Only yours.{partner && ` ${partner.name}’s stay as they are.`}
      </p>
      <Card as="ul" aria-label="Parts" className="divide-y border">
        {ACCENT_PARTS.map((key) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => setPart(key)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-accent active:bg-accent"
            >
              <span className="min-w-0 flex-1 truncate">{PART_NAMES[key]}</span>
              <span className="text-sm text-muted-foreground">
                {accentName(colourOf(accents, key))}
              </span>
              <MoneyColourDot accent={colourOf(accents, key)} />
              <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </Card>

      <section aria-labelledby="money-colour-sets" className="flex flex-col gap-3">
        <h2 id="money-colour-sets" className="type-heading">
          Or pick a set
        </h2>
        {ACCENT_SETS.map((set) => (
          <Card
            key={set.name}
            as="button"
            type="button"
            aria-pressed={set.name === shown}
            onClick={() => pickSet(set.name, set.accents)}
            className={cn(
              'flex min-h-14 items-center gap-3 border px-4 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              set.name === shown && 'border-primary ring-1 ring-primary',
            )}
          >
            <span className="min-w-0 flex-1 truncate">{set.name}</span>
            <span className="flex -space-x-1.5">
              {ACCENT_PARTS.map((key) => (
                // The ring is the card's colour, so it is outside the dot, which has its own.
                <span key={key} className="rounded-full ring-2 ring-card">
                  <MoneyColourDot accent={colourOf(set.accents, key)} />
                </span>
              ))}
            </span>
          </Card>
        ))}
      </section>

      <MoneyColourSheet
        title={part ? PART_NAMES[part] : ''}
        isOpen={part !== null}
        current={colourOf(accents, part ?? 'mine')}
        partnerName={partner?.name ?? 'Your partner'}
        onPick={(accent) => part && choose({ [part]: accent })}
        onClose={() => setPart(null)}
      />
    </div>
  )
}
