'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import {
  BODY_AREA_LABELS,
  ROUTINE_GOAL_KEYS,
  type BodyArea,
  type InjuryLevel,
  type RoutineGoal,
} from '../../domain/fitness.constants'
import { toDayKey } from '../../domain/fitness-day.entity'
import { areaToAskAbout } from '../../domain/fitness-loom.entity'
import { routineRequestSchema, type RoutineRequest } from '../../domain/fitness-routine.entity'
import type { RoutinePreview } from '../../server/fitness.container'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { readNumber, readText } from './fitness-form'

const GOAL_WORDS: Record<RoutineGoal, string> = {
  strength: 'get stronger',
  muscle: 'build muscle',
  general: 'stay generally fit',
}

const BLANK =
  'h-9.5 rounded-t-lg border-b-2 border-(--app-bar) bg-muted px-2.5 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

type PlanRequestProps = {
  sendFeelings: boolean
  onDrafted: (preview: RoutinePreview) => void
}

/**
 * The ask, as one sentence to fill in. A note about a body area that isn't recorded as an injury is
 * asked about first, because only recorded injuries limit what the coach may plan.
 */
export const PlanRequest = ({ sendFeelings, onDrafted }: PlanRequestProps) => {
  const { data, ask, run } = useFitnessStore()
  const now = useNow()
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState<{ request: RoutineRequest; area: BodyArea } | null>(null)

  const send = async (request: RoutineRequest) => {
    setWaiting(null)
    setIsBusy(true)
    const preview = await ask((app) => app.draftRoutine({ ...request, sendFeelings }))
    setIsBusy(false)
    if (preview) onDrafted(preview)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parsed = routineRequestSchema.safeParse({
      goal: readText(form, 'goal'),
      daysPerWeek: readNumber(form, 'days'),
      minutesPerSession: readNumber(form, 'minutes'),
      note: readText(form, 'note'),
    })
    if (!parsed.success) return setError('Pick 1 to 7 days a week, and 20 to 180 minutes each.')
    setError('')
    const area = areaToAskAbout(parsed.data.note, data.injuries)
    if (area) return setWaiting({ request: parsed.data, area })
    void send(parsed.data)
  }

  const answer = async (level: InjuryLevel | null) => {
    if (!waiting) return
    const { request, area } = waiting
    if (level) {
      const draft = {
        area,
        side: 'both' as const,
        level,
        note: '',
        startedOn: toDayKey(now),
        healedOn: null,
      }
      const isSaved = await run(
        (app) => app.saveInjury({ id: null, draft }),
        'Added to your injuries',
      )
      if (!isSaved) return
    }
    await send(request)
  }

  const area = waiting && BODY_AREA_LABELS[waiting.area].toLowerCase()
  return (
    <Card as="section" aria-label="Ask the coach" className="flex flex-col gap-3 px-5 py-3">
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-x-2 gap-y-2 text-lg font-light"
      >
        <label htmlFor="plan-goal">Help me</label>
        <select
          id="plan-goal"
          name="goal"
          defaultValue={data.routine?.goal ?? 'muscle'}
          className={BLANK}
        >
          {ROUTINE_GOAL_KEYS.map((goal) => (
            <option key={goal} value={goal}>
              {GOAL_WORDS[goal]}
            </option>
          ))}
        </select>
        on
        <input
          type="number"
          name="days"
          aria-label="Days a week"
          min={1}
          max={7}
          defaultValue={data.routine?.daysPerWeek ?? 3}
          className={`${BLANK} w-14`}
        />
        days a week, about
        <input
          type="number"
          name="minutes"
          aria-label="Minutes a session"
          min={20}
          max={180}
          step={5}
          defaultValue={60}
          className={`${BLANK} w-18`}
        />
        minutes each.
        <input
          type="text"
          name="note"
          aria-label="Anything else for the coach"
          maxLength={200}
          placeholder="Anything else? Such as: no barbell on Fridays"
          className={`${BLANK} min-w-48 flex-1 font-normal placeholder:text-muted-foreground`}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={isBusy || waiting !== null}
          className="h-9.5 text-sm"
        >
          {isBusy ? 'Drafting…' : 'Ask the coach'}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {waiting && (
        <div
          role="group"
          aria-label={`About your ${area}`}
          className="flex flex-wrap items-center gap-2"
        >
          <p className="mr-auto text-sm">
            <strong className="font-semibold">Should the plan protect your {area}?</strong> Only
            recorded injuries are kept out of a plan.
          </p>
          <Button className="h-9 text-sm" onClick={() => void answer('careful')}>
            Careful: lighter lifts
          </Button>
          <Button variant="secondary" className="h-9 text-sm" onClick={() => void answer('avoid')}>
            Avoid: leave them out
          </Button>
          <Button variant="secondary" className="h-9 text-sm" onClick={() => void answer(null)}>
            It’s fine
          </Button>
        </div>
      )}
    </Card>
  )
}
