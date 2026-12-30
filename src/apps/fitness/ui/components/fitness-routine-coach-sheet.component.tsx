'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { ROUTINE_GOAL_KEYS, ROUTINE_GOALS, type RoutineGoal } from '../../domain/fitness.constants'
import type { RoutinePreview } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachPrivacy } from './fitness-coach-privacy.component'
import { FIELD, readNumber, readText } from './fitness-form'
import { newLiftKeys, NewLiftsNote } from './fitness-new-lifts-note.component'
import { NotMedicalAdvice } from './fitness-not-medical.component'
import { RoutineDays } from './fitness-routine-days.component'

type RoutineCoachSheetProps = { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Asks the coach for a routine from the person's maxes and injuries, shows it, and only replaces
 * the current plan when they choose to use it.
 */
export const RoutineCoachSheet = ({ open, onOpenChange }: RoutineCoachSheetProps) => {
  const { data, ask, run } = useFitnessStore()
  const [preview, setPreview] = useState<RoutinePreview | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const saving = useOneAtATime()
  const [error, setError] = useState('')
  const current = data.routine

  const close = (isOpen: boolean) => {
    if (!isOpen) {
      setPreview(null)
      setError('')
    }
    onOpenChange(isOpen)
  }

  const draft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const daysPerWeek = readNumber(form, 'daysPerWeek')
    const minutesPerSession = readNumber(form, 'minutes')
    if (
      daysPerWeek === null ||
      !Number.isInteger(daysPerWeek) ||
      daysPerWeek < 1 ||
      daysPerWeek > 7
    ) {
      return setError('Pick between 1 and 7 days a week.')
    }
    if (
      minutesPerSession === null ||
      !Number.isInteger(minutesPerSession) ||
      minutesPerSession < 20 ||
      minutesPerSession > 180
    ) {
      return setError('Pick between 20 and 180 minutes a session.')
    }
    setError('')
    setIsBusy(true)
    const answer = await ask((app) =>
      app.draftRoutine({
        goal: readText(form, 'goal') as RoutineGoal,
        daysPerWeek,
        minutesPerSession,
        note: readText(form, 'note'),
      }),
    )
    setIsBusy(false)
    if (answer) setPreview(answer)
  }

  const use = async () => {
    if (!preview) return
    const { routine } = preview
    const newLifts = newLiftKeys(preview.newLifts)
    if (
      await saving.once(() =>
        run((app) => app.saveRoutine(routine, newLifts), `${routine.name} is your plan now`),
      )
    ) {
      close(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Build with the coach"
      description="From your 3-rep maxes, working around your injuries."
    >
      {!preview && (
        <form aria-label="Routine request" onSubmit={draft} className="flex flex-col gap-4">
          <label className={FIELD}>
            Goal
            <Select name="goal" defaultValue={current?.goal ?? 'strength'} className="h-11">
              {ROUTINE_GOAL_KEYS.map((goal) => (
                <option key={goal} value={goal}>
                  {ROUTINE_GOALS[goal]}
                </option>
              ))}
            </Select>
          </label>
          <div className="flex gap-3">
            <label className={FIELD}>
              Days a week
              <Input
                name="daysPerWeek"
                inputMode="numeric"
                defaultValue={String(current?.daysPerWeek ?? 3)}
              />
            </label>
            <label className={FIELD}>
              Minutes a session
              <Input name="minutes" inputMode="numeric" defaultValue="60" />
            </label>
          </div>
          <label className={FIELD}>
            Anything else for the coach (optional)
            <Input name="note" maxLength={200} placeholder="For example: no barbell on Fridays" />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block" disabled={isBusy}>
            {isBusy ? 'Drafting…' : 'Draft a routine'}
          </Button>
          <CoachPrivacy />
        </form>
      )}
      {preview && (
        <div className="flex flex-col gap-4">
          <section aria-label="Preview" className="flex flex-col gap-2">
            <h2 className="type-heading">{preview.routine.name}</h2>
            <p>{preview.routine.summary}</p>
          </section>
          <RoutineDays
            days={preview.routine.days}
            exercises={[...data.exercises, ...preview.newLifts]}
            injuries={data.injuries}
          />
          {preview.removed.length > 0 && (
            <section aria-label="Left out" className="flex flex-col gap-1">
              <h2 className="type-heading">Left out</h2>
              <ul className="flex flex-col gap-1 type-caption">
                {preview.removed.map((removed) => (
                  <li key={removed.exerciseKey}>
                    {removed.name}: {removed.reason}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <NewLiftsNote lifts={preview.newLifts} />
          <NotMedicalAdvice />
          <Button size="block" disabled={saving.isBusy} onClick={use}>
            Use this routine
          </Button>
          <Button variant="secondary" size="block" onClick={() => setPreview(null)}>
            Try again
          </Button>
          {current && (
            <p className="type-caption">
              Using it replaces {current.name}, which stays in history.
            </p>
          )}
        </div>
      )}
    </Sheet>
  )
}
