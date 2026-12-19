'use client'

import { RSVP_LABELS, type Rsvp } from '../../domain/wedding.constants'
import type { PersonDraft } from '../../domain/wedding-invite.entity'
import { formatMonth } from '../../domain/wedding-rsvp.entity'
import { WeddingChoice } from './wedding-choice.component'

export const PLANNER_RSVPS: readonly Rsvp[] = ['yes', 'no', 'maybe', 'waiting']

type PersonAnswersProps = {
  /** The person's name, or "Person 2" before one is typed; names the group for screen readers. */
  label: string
  person: Omit<PersonDraft, 'name'>
  /** For a maybe: the month they asked us to check back, shown under the answers. */
  checkBackOn?: string | null
  onChange: (changes: Partial<Omit<PersonDraft, 'name'>>) => void
}

/** One person's Church and Dinner, and their RSVP, as a row of choices (ADR-0011 amendment). */
export const WeddingPersonAnswers = ({
  label,
  person,
  checkBackOn,
  onChange,
}: PersonAnswersProps) => (
  <fieldset className="flex flex-col gap-2">
    <legend className="sr-only">{label}</legend>
    <div className="flex gap-2">
      <WeddingChoice
        size="chip"
        pressed={person.attendsChurch}
        onClick={() => onChange({ attendsChurch: !person.attendsChurch })}
      >
        Church
      </WeddingChoice>
      <WeddingChoice
        size="chip"
        pressed={person.attendsDinner}
        onClick={() => onChange({ attendsDinner: !person.attendsDinner })}
      >
        Dinner
      </WeddingChoice>
    </div>
    <div className="flex flex-wrap gap-2">
      {PLANNER_RSVPS.map((rsvp) => (
        <WeddingChoice
          key={rsvp}
          size="chip"
          pressed={person.rsvp === rsvp}
          tone={rsvp === 'no' ? 'earth' : 'sage'}
          onClick={() => onChange({ rsvp })}
        >
          {RSVP_LABELS[rsvp]}
        </WeddingChoice>
      ))}
    </div>
    {person.rsvp === 'maybe' && checkBackOn && (
      <p className="text-xs text-muted-foreground">{`Check back in ${formatMonth(checkBackOn)}`}</p>
    )}
  </fieldset>
)
