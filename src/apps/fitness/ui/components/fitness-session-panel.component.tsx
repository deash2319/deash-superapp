import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { dayWithWeekday, shortDay } from '../../domain/fitness-day.entity'
import { changeText, type HillSession } from '../../domain/fitness-hills.entity'
import { TONES } from './fitness-hill-shapes'

type SessionPanelProps = { session: HillSession; onOpen: () => void }

/** The workout picked on the hills: what was done in it, and the way to change it. */
export const SessionPanel = ({ session, onOpen }: SessionPanelProps) => {
  const lifts = session.hills.flatMap((hill) => (hill.kind === 'lift' ? [hill] : []))
  const sets = lifts.reduce((sum, hill) => sum + hill.peaks.length, 0)
  const summary = [
    lifts.length > 0 && `${lifts.length} ${lifts.length === 1 ? 'exercise' : 'exercises'}`,
    sets > 0 && `${sets} ${sets === 1 ? 'set' : 'sets'}`,
    session.kcal !== null && `${session.kcal} kcal`,
  ].filter(Boolean)
  return (
    <Card
      isDense
      as="section"
      aria-label="Picked workout"
      className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4.5 py-4"
    >
      <div>
        <p className="text-muted-foreground">{dayWithWeekday(session.day)}</p>
        <h2 className="text-xl">{session.name}</h2>
        <p className="text-muted-foreground">{summary.join(', ')}</p>
      </div>
      <ul className="flex flex-col divide-y border-t">
        {session.hills.map((hill) => (
          <li key={hill.id} className="flex items-baseline gap-2.5 py-2.5">
            <i
              className="size-2.5 shrink-0 rounded-full"
              style={{
                background: hill.kind === 'lift' ? TONES[hill.tone] : 'var(--lift-cardio)',
              }}
            />
            <span className="flex-1">
              <span className="block font-medium">{hill.name}</span>
              <span className="text-[13px] text-muted-foreground">
                {hill.kind === 'lift' ? hill.sets : `${hill.minutes} min`}
              </span>
            </span>
            {hill.kind === 'lift' && (
              <span className="text-right text-[13px] text-muted-foreground">
                {hill.before === null ? (
                  'first time'
                ) : (
                  <>
                    <b className="font-semibold text-foreground">
                      {changeText(hill.before, hill.unit)}
                    </b>
                    <br />
                    since {shortDay(hill.before.day)}
                  </>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Button className="mt-auto shrink-0" onClick={onOpen}>
        Open workout
      </Button>
    </Card>
  )
}
