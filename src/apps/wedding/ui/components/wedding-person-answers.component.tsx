'use client'

import {
  EVENT_LABELS,
  RSVP_LABELS,
  WEDDING_EVENTS,
  type Rsvp,
  type WeddingEvent,
} from '../../domain/wedding.constants'
import type { PersonDraft } from '../../domain/wedding-invite.entity'
import { formatMonth } from '../../domain/wedding-rsvp.entity'
import { WeddingChoice } from './wedding-choice.component'

export const PLANNER_RSVPS: readonly Rsvp[] = ['yes', 'no', 'maybe', 'waiting']

type Answers = Omit<PersonDraft, 'name'>

const INVITED: Record<WeddingEvent, 'attendsChurch' | 'attendsDinner'> = {
  church: 'attendsChurch',
  dinner: 'attendsDinner',
}
const ANSWER: Record<WeddingEvent, 'churchRsvp' | 'dinnerRsvp'> = {
  church: 'churchRsvp',
  dinner: 'dinnerRsvp',
}

type PersonAnswersProps = {
  /** The person's name, or "Person 2" before one is typed; names the groups for screen readers. */
  label: string
  person: Answers
  /** For a maybe: the month they asked us to check back on each event, shown under its answers. */
  checkBack?: Partial<Record<WeddingEvent, string | null>>
  onChange: (changes: Partial<Answers>) => void
}

/**
 * One person's Church and Dinner, each switched on or off with its own answer under it, because
 * church and dinner are answered apart (ADR-0020).
 */
export const WeddingPersonAnswers = ({
  label,
  person,
  checkBack = {},
  onChange,
}: PersonAnswersProps) => (
  <div className="flex flex-col gap-3">
    {WEDDING_EVENTS.map((event) => {
      const invited = person[INVITED[event]]
      const answer = person[ANSWER[event]]
      const month = checkBack[event] ?? null
      return (
        <fieldset key={event} className="flex flex-col gap-2">
          <legend className="sr-only">{`${label}, ${event}`}</legend>
          <div>
            <WeddingChoice
              size="chip"
              pressed={invited}
              onClick={() => onChange({ [INVITED[event]]: !invited })}
            >
              {EVENT_LABELS[event]}
            </WeddingChoice>
          </div>
          {invited && (
            <div className="flex flex-wrap gap-2 pl-3">
              {PLANNER_RSVPS.map((rsvp) => (
                <WeddingChoice
                  key={rsvp}
                  size="chip"
                  pressed={answer === rsvp}
                  tone={rsvp === 'no' ? 'earth' : 'sage'}
                  onClick={() => onChange({ [ANSWER[event]]: rsvp })}
                >
                  {RSVP_LABELS[rsvp]}
                </WeddingChoice>
              ))}
            </div>
          )}
          {invited && answer === 'maybe' && month && (
            <p className="pl-3 text-xs text-muted-foreground">{`Check back in ${formatMonth(month)}`}</p>
          )}
        </fieldset>
      )
    })}
  </div>
)
