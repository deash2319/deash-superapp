'use client'

import { CameraIcon, ImagesIcon, PencilIcon, SparklesIcon, XIcon } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import {
  DESCRIPTION_MAX_LENGTH,
  EATEN_PERCENT,
  RECENT_FOODS_LIMIT,
} from '../../domain/macros.constants'
import { mealForTime, recentFoods, type RecentFood } from '../../domain/macros-food-entry.entity'
import { estimateForEaten, type MealEstimate } from '../../domain/macros-meal-estimate.entity'
import { ZERO_NUTRITION } from '../../domain/macros-nutrition.entity'
import {
  addDaysToKey,
  formatDayTitle as formatDay,
  toDateKey,
  type DateKey,
} from '../../domain/macros-day.entity'
import { estimateMealAction } from '../../server/macros.actions'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosPhoto } from '../hooks/use-macros-photo.hook'
import { MACROS_ERROR_COPY, useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEatenSlider } from './macros-eaten-slider.component'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'
import { MacrosPhotoDate } from './macros-photo-date.component'
import { DAYS_LOADED } from './macros-store.component'

/** Where the numbers on the form came from. */
type Review =
  | { kind: 'manual' }
  | { kind: 'recent'; food: RecentFood }
  | { kind: 'ai'; estimate: MealEstimate; eatenPercent: number }

/** What was decided about a photo taken on another day: ask, log it on that day, or not. */
type PhotoDay = 'ask' | 'use' | 'keep'

const kcal = (value: number) => value.toLocaleString('en-SG')

/** When a food logged for an earlier day was eaten: midday, unless it is today. */
const eatenAtFor = (dateKey: DateKey, now: Date) => {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number)
  const sameDay =
    now.getFullYear() === year && now.getMonth() === month - 1 && now.getDate() === day
  return sameDay ? now : new Date(year, month - 1, day, 12)
}

type EstimateCardProps = {
  estimate: MealEstimate
  eatenPercent: number
  onEaten: (eatenPercent: number) => void
}

const EstimateCard = ({ estimate, eatenPercent, onEaten }: EstimateCardProps) => {
  const scaled = estimateForEaten(estimate, eatenPercent)
  const factor = eatenPercent / 100
  return (
    <section aria-label="AI estimate" className="flex flex-col gap-3 rounded-lg bg-secondary p-4">
      <p className="font-semibold">
        {estimate.name} · about {kcal(scaled.nutrition.calories)} kcal
      </p>
      <p className="text-sm text-muted-foreground">
        Likely {kcal(scaled.caloriesLow)} to {kcal(scaled.caloriesHigh)}
        {eatenPercent < EATEN_PERCENT.max && ` for the ${eatenPercent}% you ate`}.
        {estimate.checkTip && ` ${estimate.checkTip}`}
      </p>
      <MacrosEatenSlider value={eatenPercent} onChange={onEaten} />
      {estimate.items.length > 1 && (
        <ul className="type-caption">
          {estimate.items.map((item) => (
            <li key={item.name}>
              {item.name}: about {kcal(Math.round(item.calories * factor))} kcal
            </li>
          ))}
        </ul>
      )}
      {estimate.confidence === 'low' && (
        <p className="type-caption">The AI is not sure about this one. Check the numbers below.</p>
      )}
    </section>
  )
}

type LogSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The day the food counts towards: today, or the day being viewed. */
  dateKey: DateKey
  /** The sheet's title; it says which day when food is added to an earlier one. */
  title?: string
}

/**
 * Log a food: snap or pick a photo, describe it, or both, for an AI estimate of what the photo
 * shows; pick a recent one; or type it in. A photo from the phone's photos taken on another day
 * offers to be logged on that day.
 */
export const MacrosLogSheet = ({
  open,
  onOpenChange,
  dateKey: openedFor,
  title = 'Log food',
}: LogSheetProps) => {
  const { data, run } = useMacrosStore()
  const today = useMacrosToday()
  const id = useId()
  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [isEstimating, setIsEstimating] = useState(false)
  const [photoDay, setPhotoDay] = useState<PhotoDay>('ask')
  const photo = useMacrosPhoto()
  const recents = recentFoods(data.entries, RECENT_FOODS_LIMIT)

  // A photo taken on another day the app can show (not in the future, not before what is loaded).
  const takenOn = photo.takenAt ? toDateKey(photo.takenAt) : null
  const oldest = addDaysToKey(today, -(DAYS_LOADED - 1))
  const otherDay =
    takenOn !== null && takenOn !== openedFor && takenOn <= today && takenOn >= oldest
      ? takenOn
      : null
  const dateKey = otherDay && photoDay === 'use' ? otherDay : openedFor

  const reset = () => {
    setText('')
    setReview(null)
    setPhotoDay('ask')
    photo.clear()
  }
  const pickPhoto = (file: File | undefined) => {
    setPhotoDay('ask')
    void photo.pick(file)
  }
  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) reset()
  }

  const estimate = async () => {
    setIsEstimating(true)
    try {
      const result = await estimateMealAction({ text, photo: photo.photo })
      if (result.ok) {
        setReview({ kind: 'ai', estimate: result.value, eatenPercent: EATEN_PERCENT.max })
      } else toast.error(MACROS_ERROR_COPY[result.error])
    } catch {
      toast.error(MACROS_ERROR_COPY['ai-failed'])
    } finally {
      setIsEstimating(false)
    }
  }

  const now = new Date()
  // A photo logged on the day it was taken keeps the time it was taken, so the meal fits too.
  const eatenAt =
    otherDay && photoDay === 'use' && photo.takenAt ? photo.takenAt : eatenAtFor(dateKey, now)
  const initial = (): EntryFormValues => {
    const meal = mealForTime(eatenAt)
    if (review?.kind === 'ai') {
      const { nutrition } = estimateForEaten(review.estimate, review.eatenPercent)
      return { name: review.estimate.name, meal, nutrition, note: '' }
    }
    if (review?.kind === 'recent') {
      return { name: review.food.name, meal, nutrition: review.food.nutrition, note: '' }
    }
    return { name: text.trim(), meal, nutrition: ZERO_NUTRITION, note: '' }
  }

  const save = async (values: EntryFormValues) => {
    const source =
      review?.kind === 'ai'
        ? {
            eatenPercent: review.eatenPercent,
            estimateSource: 'ai' as const,
            aiConfidence: review.estimate.confidence,
          }
        : review?.kind === 'recent'
          ? {
              eatenPercent: review.food.eatenPercent,
              estimateSource: review.food.estimateSource,
              aiConfidence: review.food.aiConfidence,
            }
          : { eatenPercent: null, estimateSource: 'manual' as const, aiConfidence: null }
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: null,
          draft: {
            ...source,
            eatenOn: dateKey,
            eatenAt,
            meal: values.meal,
            name: values.name,
            nutrition: values.nutrition,
            note: values.note || null,
            photoPath: null,
          },
          // The gallery keeps the photo whichever way the numbers were filled in.
          photo: photo.thumb,
        }),
      `Logged ${values.name}`,
    )
    if (saved) close(false)
  }

  const canEstimate = (text.trim().length > 0 || photo.photo !== null) && !photo.isReading
  // The form is rebuilt for a new source of numbers, but only refilled when the slider moves.
  const formKey = `${review?.kind ?? 'none'}-${dateKey}`
  const numbersKey = review?.kind === 'ai' ? String(review.eatenPercent) : undefined

  return (
    <Sheet open={open} onOpenChange={close} title={title}>
      {review === null ? (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-text`}>
            <span className="text-sm font-medium">What did you eat?</span>
            <textarea
              id={`${id}-text`}
              value={text}
              maxLength={DESCRIPTION_MAX_LENGTH}
              rows={2}
              onChange={(event) => setText(event.target.value)}
              placeholder="Chicken rice, extra rice, no skin"
              className="min-h-20 rounded-md border border-input bg-card px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>

          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-label="Meal photo"
            onChange={(event) => {
              pickPhoto(event.target.files?.[0])
              event.target.value = ''
            }}
          />
          {/* No `capture`, so the phone offers its photo library instead of the camera. */}
          <input
            ref={libraryInput}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Meal photo from your photos"
            onChange={(event) => {
              pickPhoto(event.target.files?.[0])
              event.target.value = ''
            }}
          />
          {photo.preview ? (
            <div className="relative">
              {/* A local preview of the picked photo; next/image cannot show blob: addresses. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.preview}
                alt="Your meal photo"
                className="max-h-56 w-full rounded-lg object-cover"
              />
              <Button
                variant="secondary"
                size="icon"
                aria-label="Remove photo"
                className="absolute top-2 right-2"
                onClick={photo.clear}
              >
                <XIcon />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => cameraInput.current?.click()}>
                <CameraIcon aria-hidden />
                Take photo
              </Button>
              <Button variant="secondary" onClick={() => libraryInput.current?.click()}>
                <ImagesIcon aria-hidden />
                Choose photo
              </Button>
            </div>
          )}
          {photo.preview && (
            <p className="type-caption">
              Tip: keep your hand in the photo, next to the plate. It helps the AI judge the size.
            </p>
          )}
          {otherDay && photo.takenAt && photoDay === 'ask' && (
            <MacrosPhotoDate
              takenAt={photo.takenAt}
              takenOn={otherDay}
              dateKey={openedFor}
              today={today}
              onUse={() => setPhotoDay('use')}
              onKeep={() => setPhotoDay('keep')}
            />
          )}
          {otherDay && photoDay === 'use' && (
            <p className="type-caption">Logging on {formatDay(otherDay, today)}.</p>
          )}
          {photo.error && (
            <p role="alert" className="text-sm text-destructive">
              {photo.error}
            </p>
          )}

          <Button
            size="block"
            disabled={!canEstimate || isEstimating}
            onClick={() => void estimate()}
          >
            <SparklesIcon aria-hidden />
            {isEstimating ? 'Counting…' : 'Count it with AI'}
          </Button>
          <Button variant="ghost" size="block" onClick={() => setReview({ kind: 'manual' })}>
            <PencilIcon aria-hidden />
            Enter by hand
          </Button>

          {recents.length > 0 && (
            <section aria-label="Eaten recently" className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">Eaten recently</h3>
              <div className="flex flex-wrap gap-2">
                {recents.map((food) => (
                  <button
                    key={food.name}
                    type="button"
                    onClick={() => setReview({ kind: 'recent', food })}
                    className="rounded-full border bg-card px-3 py-1.5 text-sm"
                  >
                    {food.name} · {kcal(food.nutrition.calories)}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {review.kind === 'ai' && (
            <EstimateCard
              estimate={review.estimate}
              eatenPercent={review.eatenPercent}
              onEaten={(eatenPercent) => setReview({ ...review, eatenPercent })}
            />
          )}
          {dateKey !== today && (
            <p className="type-caption">Logging on {formatDay(dateKey, today)}.</p>
          )}
          <MacrosEntryForm
            key={formKey}
            numbersKey={numbersKey}
            initial={initial()}
            submitLabel="Save"
            onSubmit={(values) => void save(values)}
          >
            <Button type="button" variant="ghost" size="block" onClick={() => setReview(null)}>
              Back
            </Button>
          </MacrosEntryForm>
        </div>
      )}
    </Sheet>
  )
}
