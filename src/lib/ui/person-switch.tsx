'use client'

import { cn } from '@/lib/utils'

/** One person the switch can show, and the word on their button ("You", "Ash"). */
export type SwitchPerson = { id: string; label: string }

type PersonSwitchProps = {
  /** What the switch picks, for screen readers, such as "Whose tracker". */
  label: string
  /** You first, then the others in the household whose data this app lets you see. */
  people: readonly SwitchPerson[]
  /** The id of the person whose data is showing. */
  value: string
  onChange: (id: string) => void
  className?: string
}

/**
 * Picks whose data an app shows in the household (ADR-0013). Apps hold the choice themselves and
 * open on your own data; with only one person to show, there is nothing to pick, so it hides.
 */
export const PersonSwitch = ({ label, people, value, onChange, className }: PersonSwitchProps) => {
  if (people.length < 2) return null
  return (
    <div role="group" aria-label={label} className={cn('flex rounded-full border p-1', className)}>
      {people.map((person) => (
        <button
          key={person.id}
          type="button"
          aria-pressed={person.id === value}
          onClick={() => onChange(person.id)}
          className="h-11 min-w-0 flex-1 truncate rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-foreground"
        >
          {person.label}
        </button>
      ))}
    </div>
  )
}
