'use client'

import { useId, useState } from 'react'
import {
  formatLongDate,
  formatShortDate,
  toDateKey,
  type DateKey,
} from '../../domain/wedding-day.entity'
import type { GroupMember } from '../../domain/wedding-guest-page.entity'
import { RSVP_LABELS } from '../../domain/wedding.constants'
import {
  canAnswer,
  checkBackMonths,
  checkBackNote,
  formatMonth,
} from '../../domain/wedding-rsvp.entity'
import { answerRsvp } from '../../server/wedding-guest.actions'
import { WeddingChoice } from '../components/wedding-choice.component'

type Answer = 'yes' | 'no' | 'maybe'
const ANSWERS: readonly Answer[] = ['yes', 'no', 'maybe']
const MONTHS_OFFERED = 24

const ERRORS: Record<string, string> = {
  'rsvp-closed': 'Replies have closed — just message us instead.',
  'signed-out': 'Your page timed out. Reload and enter your code again.',
}

type RsvpCardProps = {
  member: GroupMember
  today: DateKey
  replyBy: DateKey | null
  /** "You" on your own card. */
  isMe: boolean
}

/**
 * One person's answer: yes, no or maybe, saved the moment it's tapped. A maybe can say which month
 * to check back. After the reply-by date the card only shows the answer.
 */
export const WeddingGuestRsvpCard = ({ member, today, replyBy, isMe }: RsvpCardProps) => {
  const id = useId()
  const [rsvp, setRsvp] = useState(member.rsvp)
  const [checkBackOn, setCheckBackOn] = useState(member.checkBackOn)
  const [answeredBy, setAnsweredBy] = useState(member.answeredByName)
  const [error, setError] = useState<string | null>(null)
  const isOpen = canAnswer(member, today, replyBy)
  const note = rsvp === 'maybe' && checkBackOn ? checkBackNote(checkBackOn, replyBy) : null

  const save = async (next: Answer, month: DateKey | null) => {
    const before = { rsvp, checkBackOn }
    setRsvp(next)
    setCheckBackOn(next === 'maybe' ? month : null)
    setError(null)
    const result = await answerRsvp(member.id, next, next === 'maybe' ? month : null)
    if (!result.ok) {
      setRsvp(before.rsvp)
      setCheckBackOn(before.checkBackOn)
      return setError(ERRORS[result.error] ?? 'That didn’t save. Try again in a moment.')
    }
    setAnsweredBy(null)
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-input bg-card p-4">
      <h3 className="wedding-display text-xl font-semibold">
        {member.name}
        {isMe && <span className="ml-2 text-sm font-normal text-muted-foreground">(you)</span>}
      </h3>
      <ul className="flex flex-col gap-0.5 text-sm text-muted-foreground">
        {member.attendsChurch && <li>⛪ Church ceremony</li>}
        {member.attendsDinner && <li>🍽 Dinner</li>}
      </ul>
      {isOpen ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{`Is ${member.name} coming?`}</legend>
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
          {rsvp === 'maybe' && (
            <>
              <label htmlFor={`${id}-month`} className="mt-1 text-sm">
                Check back with me in
              </label>
              <select
                id={`${id}-month`}
                value={checkBackOn ?? ''}
                onChange={(event) => void save('maybe', event.target.value || null)}
                className="h-11 rounded-xl border border-input bg-background px-3 text-base"
              >
                <option value="">Pick a month</option>
                {checkBackMonths(today, MONTHS_OFFERED).map((month) => (
                  <option key={month} value={month}>
                    {formatMonth(month)}
                  </option>
                ))}
              </select>
            </>
          )}
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </fieldset>
      ) : (
        <p className="text-sm">
          {`${RSVP_LABELS[rsvp]}${rsvp === 'maybe' && checkBackOn ? ` · we’ll check in ${formatMonth(checkBackOn)}` : ''}`}
          {replyBy && today > replyBy && (
            <span className="block text-muted-foreground">
              {`Replies closed on ${formatLongDate(replyBy)} — message us if anything changes.`}
            </span>
          )}
        </p>
      )}
      {answeredBy && member.answeredAt && (
        <p className="text-xs text-muted-foreground">
          {`Answered by ${answeredBy}, ${formatShortDate(toDateKey(new Date(member.answeredAt)))}`}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}
