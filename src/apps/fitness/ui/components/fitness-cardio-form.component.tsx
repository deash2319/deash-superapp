'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { fromDayAndTime, toDayKey, toTimeKey } from '../../domain/fitness-day.entity'
import { cardioInputSchema, type CardioInput } from '../../domain/fitness-workout.entity'
import {
  CARDIO_ACTIVITIES,
  CARDIO_ACTIVITY_KEYS,
  CARDIO_INTENSITIES,
  CARDIO_INTENSITY_HINTS,
  CARDIO_INTENSITY_LABELS,
  DANCE_STYLE_KEYS,
  DANCE_STYLES,
  MIN_ACTIVE_PERCENT,
  shareOf,
  type CardioActivity,
  type CardioIntensity,
  type DanceStyle,
} from '../../domain/fitness.constants'
import { readNow } from '../hooks/use-fitness-now.hook'
import { ChoiceChips } from './fitness-choice-chips.component'
import { FIELD, readNumber, readText } from './fitness-form'
import { Stepper } from './fitness-stepper.component'

const DANCE_STYLE_LABELS = Object.fromEntries(
  DANCE_STYLE_KEYS.map((style) => [style, DANCE_STYLES[style].label]),
) as Record<DanceStyle, string>

/** The share of a session usually spent dancing or moving, to start from. */
const usualShare = (activity: CardioActivity, style: DanceStyle) =>
  activity === 'dance' ? DANCE_STYLES[style].activePercent : (shareOf(activity)?.percent ?? 100)

const METERS = { km: 1000, m: 1 } as const

type CardioFormProps = {
  /** The activity it opens on, usually the one logged last. */
  initialActivity: CardioActivity
  /** A session already logged, to change; a new one when left out. */
  initial?: CardioInput & { endedAt: Date }
  saveLabel?: string
  isBusy: boolean
  onSave: (input: CardioInput) => void
  /** Called on every change, so whoever shows the form knows something would be lost. */
  onChange?: () => void
}

/** A cardio session, done just now or on an earlier day, asking only what its activity needs. */
export const CardioForm = ({
  initialActivity,
  initial,
  saveLabel = 'Save',
  isBusy,
  onSave,
  onChange,
}: CardioFormProps) => {
  const [today] = useState(readNow)
  const finishedAt = initial?.endedAt ?? today
  const [activity, setActivity] = useState(initialActivity)
  const [intensity, setIntensity] = useState<CardioIntensity>(initial?.intensity ?? 'moderate')
  const [danceStyle, setDanceStyle] = useState<DanceStyle>(initial?.danceStyle ?? 'class')
  const [activePercent, setActivePercent] = useState<number>(
    initial?.activePercent ?? usualShare(initialActivity, danceStyle),
  )
  const [error, setError] = useState('')
  const unit = CARDIO_ACTIVITIES[activity].distanceUnit
  const isDance = activity === 'dance'
  const share = shareOf(activity)

  const initialUnit = CARDIO_ACTIVITIES[initialActivity].distanceUnit
  const initialText = {
    minutes: initial ? String(Math.round((initial.durationSeconds / 60) * 100) / 100) : '',
    distance:
      initial?.distanceMeters && initialUnit
        ? String(initial.distanceMeters / METERS[initialUnit])
        : '',
  }

  const pickActivity = (next: CardioActivity) => {
    setActivity(next)
    setActivePercent(usualShare(next, danceStyle))
  }
  const pickStyle = (style: DanceStyle) => {
    setDanceStyle(style)
    setActivePercent(usualShare('dance', style))
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const minutes = readNumber(form, 'minutes')
    const distance = readNumber(form, 'distance')
    if (minutes === null || minutes < 1) return setError('Enter at least one minute.')
    if (unit && (distance === null || distance <= 0)) return setError('Enter the distance.')

    const day = readText(form, 'day')
    const time = readText(form, 'time')
    const picked = fromDayAndTime(day, time)
    if (!picked) return setError('Fill in the date and time.')
    if (picked > readNow()) return setError('That time is still to come.')
    // The fields hold whole minutes; left alone, the exact finish stays.
    const isUntouched = day === toDayKey(finishedAt) && time === toTimeKey(finishedAt)

    const parsed = cardioInputSchema.safeParse({
      activity,
      durationSeconds: Math.round(minutes * 60),
      distanceMeters: unit && distance !== null ? Math.round(distance * METERS[unit]) : null,
      avgHeartRate: readNumber(form, 'heartRate'),
      intensity,
      danceStyle: isDance ? danceStyle : null,
      activePercent: share ? activePercent : null,
      note: readText(form, 'note'),
      endedAt: isUntouched ? finishedAt : picked,
    })
    if (!parsed.success) return setError('Check the numbers: one of them does not look right.')
    setError('')
    onSave(parsed.data)
  }

  return (
    <form
      aria-label="Cardio"
      noValidate
      onSubmit={save}
      onChange={onChange}
      className="flex flex-col gap-4"
    >
      <label className={FIELD}>
        Activity
        <Select
          value={activity}
          onChange={(event) => pickActivity(event.target.value as CardioActivity)}
          className="h-11"
        >
          {CARDIO_ACTIVITY_KEYS.map((key) => (
            <option key={key} value={key}>
              {CARDIO_ACTIVITIES[key].label}
            </option>
          ))}
        </Select>
      </label>
      <div className="flex gap-3">
        <label className={FIELD}>
          Minutes
          <Input name="minutes" inputMode="decimal" defaultValue={initialText.minutes} />
        </label>
        {unit && (
          // Keyed by unit: 5 typed as kilometres must not turn into 5 metres.
          <label key={unit} className={FIELD}>
            Distance ({unit})
            <Input
              name="distance"
              inputMode="decimal"
              defaultValue={unit === initialUnit ? initialText.distance : ''}
            />
          </label>
        )}
      </div>
      {isDance && (
        <ChoiceChips
          label="What kind"
          value={danceStyle}
          options={DANCE_STYLE_KEYS}
          labels={DANCE_STYLE_LABELS}
          onChange={pickStyle}
        />
      )}
      {share && (
        <Stepper
          label={`Time spent ${share.verb} (%)`}
          value={activePercent}
          step={10}
          min={MIN_ACTIVE_PERCENT}
          max={100}
          whole
          onChange={(percent) => {
            setActivePercent(percent)
            onChange?.()
          }}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <ChoiceChips
          label={share ? `Intensity while ${share.verb}` : 'Intensity'}
          value={intensity}
          options={CARDIO_INTENSITIES}
          labels={CARDIO_INTENSITY_LABELS}
          onChange={setIntensity}
        />
        <p className="type-caption">{CARDIO_INTENSITY_HINTS[intensity]}</p>
      </div>
      <div className="flex gap-3">
        <label className={FIELD}>
          Date
          <Input name="day" type="date" max={toDayKey(today)} defaultValue={toDayKey(finishedAt)} />
        </label>
        <label className={FIELD}>
          Finished at
          <Input name="time" type="time" defaultValue={toTimeKey(finishedAt)} />
        </label>
      </div>
      <div className="flex gap-3">
        <label className={FIELD}>
          Average heart rate
          <Input
            name="heartRate"
            inputMode="numeric"
            placeholder="Optional"
            defaultValue={initial?.avgHeartRate ?? ''}
          />
        </label>
        <label className={FIELD}>
          Note
          <Input
            name="note"
            maxLength={200}
            placeholder="Optional"
            defaultValue={initial?.note ?? ''}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isBusy}>
        {saveLabel}
      </Button>
    </form>
  )
}
