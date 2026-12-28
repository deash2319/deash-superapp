import { formatShortDate, toDateKey } from '../../domain/wedding-day.entity'
import type { GuestPage } from '../../domain/wedding-guest-page.entity'
import { RSVP_LABELS } from '../../domain/wedding.constants'
import { formatMonth } from '../../domain/wedding-rsvp.entity'

type Me = GuestPage['me']
type LastAnswer = Me['lastAnswers'][number]

const answerText = (answer: LastAnswer) =>
  `${answer.event} ${RSVP_LABELS[answer.rsvp]}${answer.rsvp === 'maybe' && answer.checkBackOn ? ` (${formatMonth(answer.checkBackOn)})` : ''}`

/** "Ben: church Yes, dinner Maybe (March 2027) · May: church Yes", one entry per person. */
const answersText = (answers: Me['lastAnswers']) => {
  const byPerson = new Map<string, LastAnswer[]>()
  answers.forEach((answer) => {
    byPerson.set(answer.guestId, [...(byPerson.get(answer.guestId) ?? []), answer])
  })
  return [...byPerson.values()]
    .map((theirs) => `${theirs[0]?.name}: ${theirs.map(answerText).join(', ')}`)
    .join(' · ')
}

/** On a return visit: when they were last here, and what they said then. Nothing on a first visit. */
export const WeddingGuestWelcomeBack = ({ me }: { me: Me }) => {
  if (!me.lastVisitAt) return null
  const when = formatShortDate(toDateKey(new Date(me.lastVisitAt)))
  return (
    <p role="status" className="mx-6 rounded-2xl bg-secondary px-4 py-3 text-sm">
      {me.lastAnswers.length > 0
        ? `Welcome back! Last time (${when}) you said: ${answersText(me.lastAnswers)}`
        : `Welcome back! You last visited on ${when}.`}
    </p>
  )
}
