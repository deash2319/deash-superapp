'use client'

import { useId, useState } from 'react'
import { formatLongDate, type DateKey } from '../../domain/wedding-day.entity'
import { RSVP_LABELS, type Rsvp, type WeddingEvent } from '../../domain/wedding.constants'
import {
  canAnswer,
  checkBackMonths,
  checkBackNote,
  dinnerCheckBackMonths,
  formatMonth,
} from '../../domain/wedding-rsvp.entity'
import { answerRsvp } from '../../server/wedding-guest.actions'
import { WeddingChoice } from '../components/wedding-choice.component'

type Answer = 'yes' | 'no' | 'maybe'
const ANSWERS: readonly Answer[] = ['yes', 'no', 'maybe']
const MONTHS_OFFERED = 24

const HEADINGS: Record<WeddingEvent, string> = {
  church: '⛪ Church ceremony',
  dinner: '🍽 Dinner',
}

const ERRORS: Record<string, string> = {
  'rsvp-closed': 'Replies have closed — just message us instead.',
  'signed-out': 'Your page timed out. Reload and enter your code again.',
}

type EventAnswerProps = {
  guestId: string
  name: string
  event: WeddingEvent
  rsvp: Rsvp
  checkBackOn: DateKey | null
  today: DateKey
  /** Their reply-by date: their own, or the shared one. */
  replyBy: DateKey | null
  /** Called once an answer is saved. */
  onSaved: () => void
}

/**
 * One person's answer to church or dinner: yes, no or maybe, saved the moment it's tapped. A
 * maybe can say which month to check back; for dinner only months up to their reply-by date,
 * because someone on the waitlist may be waiting for the seat (ADR-0020). After the reply-by
 * date it only shows the answer; the card says replies have closed.
 */
export const WeddingGuestEventAnswer = ({
  guestId,
  name,
  event,
  rsvp: savedRsvp,
  checkBackOn: savedMonth,
  today,
  replyBy,
  onSaved,
}: EventAnswerProps) => {
  const id = useId()
  const [rsvp, setRsvp] = useState(savedRsvp)
  const [checkBackOn, setCheckBackOn] = useState(savedMonth)
  const [error, setError] = useState<string | null>(null)
  const isOpen = canAnswer(true, today, replyBy)
  const months =
    event === 'dinner'
      ? dinnerCheckBackMonths(today, MONTHS_OFFERED, replyBy)
      : checkBackMonths(today, MONTHS_OFFERED)
  const note =
    event === 'church' && rsvp === 'maybe' && checkBackOn
      ? checkBackNote(checkBackOn, replyBy)
      : null
  const holdingSeat = event === 'dinner' && rsvp === 'maybe' && replyBy !== null

  const save = async (next: Answer, month: DateKey | null) => {
    const before = { rsvp, checkBackOn }
    setRsvp(next)
    setCheckBackOn(next === 'maybe' ? month : null)
    setError(null)
    const result = await answerRsvp(guestId, event, next, next === 'maybe' ? month : null)
    if (!result.ok) {
      setRsvp(before.rsvp)
      setCheckBackOn(before.checkBackOn)
      return setError(ERRORS[result.error] ?? 'That didn’t save. Try again in a moment.')
    }
    onSaved()
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{HEADINGS[event]}</p>
      {isOpen ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{`Is ${name} coming to ${event}?`}</legend>
          <div className="flex gap-2">
            {ANSWERS.map((answer) => (
              <WeddingChoice
                key={answer}
                pressed={rsvp === answer}
                tone={answer === 'no' ? 'earth' : 'sage'}
                onClick={() => void save(answer, answer === 'maybe' ? checkBackOn : null)}
              >
                {RSVP_LABELS[answer]}
              </WeddingChoice>
            ))}
          </div>
          {rsvp === 'maybe' && months.length > 0 && (
            <>
              <label htmlFor={`${id}-month`} className="mt-1 text-sm">
                Check back with me in
              </label>
              <select
                id={`${id}-month`}
                value={checkBackOn ?? ''}
                onChange={(change) => void save('maybe', change.target.value || null)}
                className="h-11 rounded-xl border border-input bg-background px-3 text-base"
              >
                <option value="">Pick a month</option>
                {months.map((month) => (
                  <option key={month} value={month}>
                    {formatMonth(month)}
                  </option>
                ))}
              </select>
            </>
          )}
          {holdingSeat && replyBy && (
            <p className="text-sm text-muted-foreground">
              {`We’ll hold your seat until ${formatLongDate(replyBy)}. Please let us know by then.`}
            </p>
          )}
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </fieldset>
      ) : (
        <p className="text-sm">
          {`${RSVP_LABELS[rsvp]}${rsvp === 'maybe' && checkBackOn ? ` · we’ll check in ${formatMonth(checkBackOn)}` : ''}`}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
