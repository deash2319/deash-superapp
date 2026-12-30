import { useEffect, useId, useRef } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { changedParts, type EventPart } from '../../domain/calendar-edit.entity'
import type { EventDraft } from '../../domain/calendar-event.entity'
import { recurrenceLabel, whenLabel } from '../../domain/calendar-label.entity'
import { Button } from '@/lib/ui/button'

const PART_LABELS: Record<EventPart, string> = {
  title: 'Title',
  who: 'Who',
  when: 'When',
  repeats: 'Repeats',
  location: 'Location',
  notes: 'Notes',
  link: 'Link',
}

const NOTHING = 'nothing'

type Shown = { badges: readonly Badge[]; now: Date }

const describe = (part: EventPart, event: EventDraft, { badges, now }: Shown) => {
  switch (part) {
    case 'title':
      return event.title
    case 'who':
      return badges.find((badge) => badge.id === event.badgeId)?.name ?? 'nobody'
    case 'when':
      return whenLabel(event, event.startsAt, now)
    case 'repeats':
      return recurrenceLabel(event) || "Doesn't repeat"
    case 'location':
    case 'notes':
    case 'link':
      return event[part] || NOTHING
  }
}

type CalendarEditClashProps = Shown & {
  /** The event as the other person left it. */
  theirs: EventDraft
  /** What the form would save; null while something in it needs fixing first. */
  yours: EventDraft | null
  isBusy: boolean
  onUseLatest: () => void
  onKeepMine: () => void
}

/** Shown when a save was refused because the other person changed the event meanwhile. */
export const CalendarEditClash = ({
  theirs,
  yours,
  badges,
  now,
  isBusy,
  onUseLatest,
  onKeepMine,
}: CalendarEditClashProps) => {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  // Brings it into view, and has it read out, when the save was sent from higher up in the form.
  useEffect(() => heading.current?.focus(), [])

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-primary bg-background p-3 text-sm"
    >
      <h3 id={headingId} ref={heading} tabIndex={-1} className="font-medium outline-none">
        This changed since you opened it
      </h3>
      {yours && (
        <dl className="flex flex-col gap-2">
          {changedParts(theirs, yours).map((part) => (
            <div key={part}>
              <dt className="type-caption">{PART_LABELS[part]}</dt>
              <dd className="line-clamp-3 break-words">
                Theirs: {describe(part, theirs, { badges, now })}
              </dd>
              <dd className="line-clamp-3 break-words">
                Yours: {describe(part, yours, { badges, now })}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          className="flex-1"
          disabled={isBusy}
          onClick={onUseLatest}
        >
          Use the latest
        </Button>
        <Button type="button" className="flex-1" disabled={isBusy} onClick={onKeepMine}>
          Keep mine
        </Button>
      </div>
    </div>
  )
}
