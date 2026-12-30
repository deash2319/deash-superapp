'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { TODAY_FOCUS_KEYS, TODAY_FOCUSES, type TodayFocus } from '../../domain/fitness.constants'
import type { TodayRequest } from '../../domain/fitness-coach-today.entity'
import type { RoutinePreview } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachPreview } from './fitness-coach-preview.component'
import { CoachPrivacy } from './fitness-coach-privacy.component'
import { CoachSends } from './fitness-coach-sends.component'
import { FIELD, readNumber, readText } from './fitness-form'
import { newLiftKeys } from './fitness-new-lifts-note.component'

type CoachTodaySheetProps = { open: boolean; onOpenChange: (open: boolean) => void }

const FIRST_REQUEST: TodayRequest = { focus: 'any', minutes: 60, note: '' }

/** Asks the coach for one workout for today, shows it, and starts it only when chosen. */
export const CoachTodaySheet = ({ open, onOpenChange }: CoachTodaySheetProps) => {
  const { data, ask, run } = useFitnessStore()
  const [request, setRequest] = useState(FIRST_REQUEST)
  const [preview, setPreview] = useState<RoutinePreview | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [sendFeelings, setSendFeelings] = useState(true)
  const starting = useOneAtATime()
  const [error, setError] = useState('')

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
    const minutes = readNumber(form, 'minutes')
    if (minutes === null || !Number.isInteger(minutes) || minutes < 20 || minutes > 180) {
      return setError('Pick between 20 and 180 minutes.')
    }
    const asked = {
      focus: readText(form, 'focus') as TodayFocus,
      minutes,
      note: readText(form, 'note'),
    }
    setError('')
    setRequest(asked)
    setIsBusy(true)
    const answer = await ask((app) => app.draftToday({ ...asked, sendFeelings }))
    setIsBusy(false)
    if (answer) setPreview(answer)
  }

  const start = async () => {
    if (!preview) return
    const { routine, newLifts } = preview
    const isStarted = await starting.once(() =>
      run((app) => app.startToday(routine, newLiftKeys(newLifts)), `${routine.name} started`),
    )
    if (isStarted) close(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Today's workout"
      description="From what you trained lately, working around your injuries."
    >
      {preview ? (
        <div className="flex flex-col gap-4">
          <CoachPreview preview={preview} exercises={data.exercises} injuries={data.injuries} />
          <Button size="block" disabled={starting.isBusy} onClick={start}>
            Start this workout
          </Button>
          <Button variant="secondary" size="block" onClick={() => setPreview(null)}>
            Try again
          </Button>
          {data.routine && (
            <p className="type-caption">{data.routine.name} stays your weekly plan.</p>
          )}
        </div>
      ) : (
        <form aria-label="Workout request" onSubmit={draft} className="flex flex-col gap-4">
          <div className="flex gap-3">
            <label className={FIELD}>
              Focus
              <Select name="focus" defaultValue={request.focus} className="h-11">
                {TODAY_FOCUS_KEYS.map((focus) => (
                  <option key={focus} value={focus}>
                    {TODAY_FOCUSES[focus]}
                  </option>
                ))}
              </Select>
            </label>
            <label className={FIELD}>
              Minutes
              <Input name="minutes" inputMode="numeric" defaultValue={String(request.minutes)} />
            </label>
          </div>
          <label className={FIELD}>
            Anything else for the coach (optional)
            <Input
              name="note"
              maxLength={200}
              defaultValue={request.note}
              placeholder="For example: the squat rack is taken"
            />
          </label>
          <CoachSends sendFeelings={sendFeelings} onSendFeelings={setSendFeelings} />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block" disabled={isBusy}>
            {isBusy ? 'Planning…' : 'Plan my workout'}
          </Button>
          <CoachPrivacy />
        </form>
      )}
    </Sheet>
  )
}
