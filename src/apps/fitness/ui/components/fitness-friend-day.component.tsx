import {
  ActivityIcon,
  BikeIcon,
  DumbbellIcon,
  FootprintsIcon,
  TrophyIcon,
  UsersRoundIcon,
  WavesIcon,
  type LucideIcon,
} from 'lucide-react'
import { BodyMap } from '@/lib/body/body-map'
import type { FriendSession, OpenCard } from '../../domain/fitness-friend-card.entity'
import {
  measuresOf,
  musclesWorked,
  noTrainingWords,
  sessionDetail,
  sessionTitle,
  type FriendMeasure,
} from '../../domain/fitness-friend-view.entity'
import { isMuscle } from '../../domain/fitness-muscle.entity'

const ICONS: Record<FriendSession['type'], LucideIcon> = {
  gym: DumbbellIcon,
  run: FootprintsIcon,
  walk: FootprintsIcon,
  swim: WavesIcon,
  ride: BikeIcon,
  sport: TrophyIcon,
  class: UsersRoundIcon,
  other: ActivityIcon,
}

const QUARTERS = [1, 2, 3, 4]

/** Four boxes that fill up towards the target; the words beside them say the same. */
const Quarters = ({ level }: { level: number }) => (
  <span aria-hidden className="flex gap-1">
    {QUARTERS.map((quarter) => (
      <i
        key={quarter}
        data-filled={level >= quarter}
        className="h-1.5 flex-1 rounded-full bg-(--fitness-planned) data-[filled=true]:bg-(--fitness-accent-text)"
      />
    ))}
  </span>
)

const Measure = ({ measure: { label, amount, level, words } }: { measure: FriendMeasure }) => (
  <li className="flex flex-col gap-1.5">
    <span className="flex items-baseline justify-between gap-3">
      <span>
        {label}{' '}
        {amount && (
          <strong className="font-semibold tabular-nums whitespace-nowrap">{amount}</strong>
        )}
      </span>
      {words && <span className="text-right type-caption">{words}</span>}
    </span>
    {level !== null && <Quarters level={level} />}
  </li>
)

const Session = ({ session }: { session: FriendSession }) => {
  const Icon = ICONS[session.type]
  const detail = sessionDetail(session)
  return (
    <li className="flex items-start gap-2.5">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-(--fitness-accent-text)" />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium break-words">{sessionTitle(session)}</span>
        {detail && <span className="type-caption tabular-nums">{detail}</span>}
      </span>
    </li>
  )
}

/** The body from both sides with what was worked in colour, as elsewhere in Fitness. */
const WorkedMuscles = ({ card }: { card: OpenCard }) => {
  const worked = musclesWorked(card)
  if (worked.size === 0) return null
  return (
    <div className="flex shrink-0 gap-1">
      {(['front', 'back'] as const).map((view) => (
        <BodyMap
          key={view}
          view={view}
          label={`What ${card.name} trained, from the ${view}`}
          paint={(part) =>
            isMuscle(part) && worked.has(part) ? { fill: 'var(--body-worked)' } : null
          }
          className="h-28 w-auto"
        />
      ))}
    </div>
  )
}

/**
 * One card as a day: the training with the muscles it worked, then totals and how near their
 * targets. What the card leaves out is left out here too, never filled in or held against them.
 * All text from a friend's app is drawn as plain text.
 */
export const FriendDay = ({ card }: { card: OpenCard }) => {
  const sessions = card.sessions ?? []
  const noTraining = noTrainingWords(card)
  const measures = measuresOf(card)
  if (sessions.length === 0 && !noTraining && measures.length === 0) {
    return <p className="type-caption">Nothing is shared yet, only the name.</p>
  }
  return (
    <div className="flex flex-col gap-4">
      {sessions.length > 0 && (
        <div className="flex items-start justify-between gap-3">
          <ul aria-label="Training" className="flex min-w-0 flex-col gap-3">
            {sessions.map((session, index) => (
              <Session key={index} session={session} />
            ))}
          </ul>
          <WorkedMuscles card={card} />
        </div>
      )}
      {noTraining && <p className="text-muted-foreground">{noTraining}</p>}
      {measures.length > 0 && (
        <ul aria-label="Totals" className="flex flex-col gap-3">
          {measures.map((measure) => (
            <Measure key={measure.key} measure={measure} />
          ))}
        </ul>
      )}
    </div>
  )
}
