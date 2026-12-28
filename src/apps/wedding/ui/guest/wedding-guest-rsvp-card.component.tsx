'use client'

import { useState } from 'react'
import {
  formatLongDate,
  formatShortDate,
  toDateKey,
  type DateKey,
} from '../../domain/wedding-day.entity'
import type { GroupMember } from '../../domain/wedding-guest-page.entity'
import { WEDDING_EVENTS } from '../../domain/wedding.constants'
import { answerFor, isInvitedTo } from '../../domain/wedding-invite.entity'
import { WeddingGuestEventAnswer } from './wedding-guest-event-answer.component'

type RsvpCardProps = {
  member: GroupMember
  today: DateKey
  /** "You" on your own card. */
  isMe: boolean
}

/**
 * One person's answers: one block for each event they're invited to, church and dinner answered
 * apart (ADR-0020), each saved the moment it's tapped. After their reply-by date the card only
 * shows the answers.
 */
export const WeddingGuestRsvpCard = ({ member, today, isMe }: RsvpCardProps) => {
  const [answeredBy, setAnsweredBy] = useState(member.answeredByName)
  const { replyBy } = member
  const events = WEDDING_EVENTS.filter((event) => isInvitedTo(member, event))

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-input bg-card p-4">
      <h3 className="wedding-display text-xl font-semibold">
        {member.name}
        {isMe && <span className="ml-2 text-sm font-normal text-muted-foreground">(you)</span>}
      </h3>
      {events.map((event) => {
        const answer = answerFor(member, event)
        return (
          <WeddingGuestEventAnswer
            key={event}
            guestId={member.id}
            name={member.name}
            event={event}
            rsvp={answer.rsvp}
            checkBackOn={answer.checkBackOn}
            today={today}
            replyBy={replyBy}
            onSaved={() => setAnsweredBy(null)}
          />
        )
      })}
      {replyBy && today > replyBy && (
        <p className="text-sm text-muted-foreground">
          {`Replies closed on ${formatLongDate(replyBy)} — message us if anything changes.`}
        </p>
      )}
      {answeredBy && member.answeredAt && (
        <p className="text-xs text-muted-foreground">
          {`Answered by ${answeredBy}, ${formatShortDate(toDateKey(new Date(member.answeredAt)))}`}
        </p>
      )}
    </li>
  )
}
