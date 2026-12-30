'use client'

import {
  useCalendarQuickAdd,
  type CalendarQuickAddState,
} from '../hooks/use-calendar-quick-add.hook'
import { CalendarAmPmSheet } from './calendar-ampm-sheet.component'
import { onBadge } from './calendar-badge-dot.component'
import { CalendarClashHint } from './calendar-clash-hint.component'
import { CalendarIntentCard } from './calendar-intent-card.component'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'

type CalendarQuickAddBarProps = { quickAdd: CalendarQuickAddState; className?: string }

/** The preview's words, with a dot in the badge's colour. */
export const CalendarQuickAddPreview = ({
  quickAdd: { preview, isCancel },
  className,
}: CalendarQuickAddBarProps) =>
  preview && (
    <div className={cn('flex flex-col gap-1 text-xs', className)}>
      <p
        aria-live="polite"
        className={cn(
          'flex min-h-4 items-center gap-2',
          isCancel ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            isCancel ? 'bg-destructive' : 'bg-muted-foreground',
          )}
          style={preview.colour ? { background: preview.colour } : undefined}
        />
        <span className="truncate">{preview.text}</span>
      </p>
      <CalendarClashHint draft={preview.draft} />
    </div>
  )

/** The phone's bar: the preview or the AI's card above the box, the badges under it. */
export const CalendarQuickAddBar = ({ quickAdd, className }: CalendarQuickAddBarProps) => {
  const { badges, intent, pending, selectedBadgeId } = quickAdd
  return (
    <div className={cn('px-5 pt-3 pb-3', className)}>
      {intent && (
        <CalendarIntentCard
          intent={intent}
          badges={badges}
          now={quickAdd.now}
          onConfirm={() => quickAdd.closeIntent(true)}
          onCancel={() => quickAdd.closeIntent(false)}
          className="mb-3"
        />
      )}
      <CalendarQuickAddPreview quickAdd={quickAdd} className="mb-2" />
      <form onSubmit={quickAdd.submit} className="flex gap-2">
        <label htmlFor="calendar-quick-add" className="sr-only">
          Add or cancel an event
        </label>
        <input
          id="calendar-quick-add"
          value={quickAdd.text}
          onChange={(change) => quickAdd.setText(change.target.value)}
          placeholder="beach holiday, aug 10 to aug 15"
          autoComplete="off"
          enterKeyHint="done"
          className="h-12 min-w-0 flex-1 rounded-(--radius) border border-input bg-card px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button
          type="submit"
          variant={quickAdd.isCancel ? 'destructive' : 'primary'}
          className="h-12"
          aria-busy={quickAdd.isThinking}
          disabled={!quickAdd.canSubmit}
        >
          {quickAdd.buttonLabel}
        </Button>
      </form>
      <div role="radiogroup" aria-label="Add to" className="mt-2 flex gap-1.5">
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
                'h-11 flex-1 truncate rounded-md border-[1.5px] bg-card px-2 text-xs font-medium',
                isSelected ? 'border-transparent' : 'text-muted-foreground',
              )}
              style={isSelected ? onBadge(badge.colour) : undefined}
            >
              add to {badge.name}
            </button>
          )
        })}
      </div>
      {pending && (
        <CalendarAmPmSheet
          pending={pending}
          colour={badges.find((badge) => badge.id === pending.badgeId)?.colour}
          onConfirm={quickAdd.confirm}
          onCancel={quickAdd.cancelPending}
        />
      )}
    </div>
  )
}

/**
 * The one-line way to add ("dinner fri 7pm for us") or remove ("cancel dinner fri").
 * Sits just above the bottom bar, within reach of a thumb.
 */
export const CalendarQuickAdd = ({ className }: { className?: string }) => (
  <CalendarQuickAddBar quickAdd={useCalendarQuickAdd()} className={className} />
)
