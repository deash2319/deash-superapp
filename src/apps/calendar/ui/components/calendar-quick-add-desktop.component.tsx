import { useState } from 'react'
import type { CalendarQuickAddState } from '../hooks/use-calendar-quick-add.hook'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { CalendarAmPmQuestion } from './calendar-ampm-sheet.component'
import { CalendarBadgeDot, onBadge } from './calendar-badge-dot.component'
import { CalendarIntentCard } from './calendar-intent-card.component'
import { CalendarQuickAddPreview } from './calendar-quick-add.component'

type CalendarQuickAddDesktopProps = {
  quickAdd: CalendarQuickAddState
  /** What the box can read, shown until something has been typed. */
  help: string
}

const CARD = 'rounded-(--radius) border bg-popover p-4 text-popover-foreground shadow-xl'

/**
 * The laptop's quick add: one line under the header. What it says or asks opens below the box, over
 * the view, so nothing moves under the pointer.
 */
export const CalendarQuickAddDesktop = ({ quickAdd, help }: CalendarQuickAddDesktopProps) => {
  const { badges, intent, pending, preview, selectedBadgeId, text } = quickAdd
  const [isHelping, setIsHelping] = useState(false)

  const below = pending ? (
    <section aria-label="Just to confirm" className={cn(CARD, 'flex flex-col gap-4')}>
      <p>
        <span className="block font-medium">Just to confirm</span>
        <span className="type-caption">{pending.title}</span>
      </p>
      <CalendarAmPmQuestion
        pending={pending}
        colour={badges.find((badge) => badge.id === pending.badgeId)?.colour}
        onConfirm={quickAdd.confirm}
        onCancel={quickAdd.cancelPending}
      />
    </section>
  ) : intent ? (
    <CalendarIntentCard
      intent={intent}
      badges={badges}
      now={quickAdd.now}
      onConfirm={() => quickAdd.closeIntent(true)}
      onCancel={() => quickAdd.closeIntent(false)}
      className="bg-popover shadow-xl"
    />
  ) : preview ? (
    <CalendarQuickAddPreview quickAdd={quickAdd} className={cn(CARD, 'px-4 py-3 text-sm')} />
  ) : isHelping ? (
    <p className={cn(CARD, 'type-caption px-4 py-3')}>{help}</p>
  ) : null

  return (
    <div className="relative z-30">
      <Card isDense className="rounded-(--radius) border p-2">
        <form onSubmit={quickAdd.submit} className="flex items-center gap-1.5">
          <label htmlFor="calendar-quick-add" className="sr-only">
            Add or cancel an event
          </label>
          <input
            id="calendar-quick-add"
            value={text}
            onChange={(change) => {
              quickAdd.setText(change.target.value)
              setIsHelping(false)
            }}
            onFocus={() => setIsHelping(text === '')}
            onBlur={() => setIsHelping(false)}
            placeholder="beach holiday, aug 10 to aug 15"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-md bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <div role="radiogroup" aria-label="Add to" className="flex shrink-0 gap-1.5">
            {badges.map((badge) => {
              const isSelected = badge.id === selectedBadgeId
              return (
                <button
                  key={badge.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => quickAdd.setSelectedBadgeId(badge.id)}
                  className={cn(
                    'flex h-11 max-w-36 items-center gap-1.5 rounded-md border px-3 text-[0.8125rem] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    isSelected ? 'border-transparent' : 'text-muted-foreground hover:bg-accent',
                  )}
                  style={isSelected ? onBadge(badge.colour) : undefined}
                >
                  {!isSelected && <CalendarBadgeDot badge={badge} className="size-2" />}
                  <span className="truncate">add to {badge.name}</span>
                </button>
              )
            })}
          </div>
          <Button
            type="submit"
            variant={quickAdd.isCancel ? 'destructive' : 'primary'}
            className="min-w-20"
            aria-busy={quickAdd.isThinking}
            disabled={!quickAdd.canSubmit}
          >
            {quickAdd.buttonLabel}
          </Button>
        </form>
      </Card>
      {below && <div className="absolute top-full left-0 mt-2 w-full max-w-lg">{below}</div>}
    </div>
  )
}
