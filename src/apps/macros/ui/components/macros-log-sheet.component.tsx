'use client'

import { PencilIcon, SparklesIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { FoodIcon } from '@/lib/food/food-plate'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { Textarea } from '@/lib/ui/textarea'
import { toast } from '@/lib/ui/toast'
import {
  DESCRIPTION_MAX_LENGTH,
  EATEN_PERCENT,
  RECENT_FOODS_LIMIT,
} from '../../domain/macros.constants'
import { mealForTime, recentFoods, type RecentFood } from '../../domain/macros-food-entry.entity'
import {
  partsForName,
  withRememberedKinds,
  type FoodPart,
} from '../../domain/macros-food-part.entity'
import {
  estimateForEaten,
  partsOf,
  type MealEstimate,
} from '../../domain/macros-meal-estimate.entity'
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
import { MacrosFoodKinds, MacrosFoodParts } from './macros-food-parts.component'
import { MacrosPhotoDate } from './macros-photo-date.component'
import { MacrosPhotoPicker } from './macros-photo-picker.component'
import { MacrosThumbnailCrop } from './macros-thumbnail-crop.component'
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
  parts: FoodPart[]
  onParts: (parts: FoodPart[]) => void
}

const EstimateCard = ({ estimate, eatenPercent, onEaten, parts, onParts }: EstimateCardProps) => {
  const scaled = estimateForEaten(estimate, eatenPercent)
  const factor = eatenPercent / 100
  return (
    <section aria-label="AI estimate" className="flex flex-col gap-3 rounded-lg bg-secondary p-4">
      <div className="flex items-center gap-3">
        <FoodIcon parts={parts} size={44} />
        <p className="font-semibold">
          {estimate.name} · about {kcal(scaled.nutrition.calories)} kcal
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        Likely {kcal(scaled.caloriesLow)} to {kcal(scaled.caloriesHigh)}
        {eatenPercent < EATEN_PERCENT.max && ` for the ${eatenPercent}% you ate`}.
        {estimate.checkTip && ` ${estimate.checkTip}`}
      </p>
      <MacrosEatenSlider value={eatenPercent} onChange={onEaten} />
      <MacrosFoodParts parts={parts} onChange={onParts} factor={factor} />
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
  /** Takes over when several photos are picked at once; without it only one can be picked. */
  onPickSeveral?: (files: File[]) => void
}

/**
 * Log a food: add a photo, describe it, or both, for an AI estimate of what the photo shows; pick
 * a recent one; or type it in. One button adds photos, and several at once go to their own sheet. A photo from the phone's photos taken on another day
 * offers to be logged on that day.
 */
export const MacrosLogSheet = ({
  open,
  onOpenChange,
  dateKey: openedFor,
  title = 'Log food',
  onPickSeveral,
}: LogSheetProps) => {
  const { data, run } = useMacrosStore()
  const today = useMacrosToday()
  const id = useId()
  const [text, setText] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  /** What the meal was made of; null until the AI or the person says. */
  const [parts, setParts] = useState<FoodPart[] | null>(null)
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
    setParts(null)
    setPhotoDay('ask')
    photo.clear()
  }
  const pickPhoto = (file: File) => {
    setPhotoDay('ask')
    void photo.pick(file)
  }
  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) reset()
  }
  // Words already typed stay on this sheet: they are about one meal, not all of these photos.
  const handOver = (files: File[]) => {
    onOpenChange(false)
    onPickSeveral?.(files)
  }

  const estimate = async () => {
    setIsEstimating(true)
    try {
      const result = await estimateMealAction({ text, photo: photo.photo })
      if (result.ok) {
        setReview({ kind: 'ai', estimate: result.value, eatenPercent: EATEN_PERCENT.max })
        setParts(
          withRememberedKinds(partsOf(result.value), partsForName(data.entries, result.value.name)),
        )
        photo.frameFood(result.value.foodBox)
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
            // Nothing picked: a food logged before by this name is drawn as it was then.
            parts: parts ?? partsForName(data.entries, values.name),
          },
          // The gallery keeps the photo's square whichever way the numbers were filled in.
          photo: photo.thumbnail(),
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
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor={`${id}-text`}>
              What did you eat?
            </label>
            <div className="rounded-md border border-input bg-card focus-within:ring-3 focus-within:ring-ring/50">
              <Textarea
                id={`${id}-text`}
                value={text}
                maxLength={DESCRIPTION_MAX_LENGTH}
                rows={2}
                onChange={(event) => setText(event.target.value)}
                placeholder="Chicken rice, extra rice, no skin"
                className="block min-h-16 resize-none border-0 bg-transparent focus-visible:ring-0"
              />
              {(photo.preview || photo.error) && (
                <div className="flex flex-col gap-3 px-3 pt-2">
                  {photo.preview &&
                    (photo.isReading ? (
                      <p role="status" className="type-caption">
                        Reading the photo…
                      </p>
                    ) : (
                      <MacrosThumbnailCrop photo={photo} onRemove={photo.clear} />
                    ))}
                  {photo.preview && (
                    <p className="type-caption">
                      Tip: keep your hand in the photo, next to the plate. It helps the AI judge the
                      size.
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
                </div>
              )}
              {/* Every way to log, in one row: the photo and by hand, then the main button. */}
              <div className="flex items-center gap-1 p-2">
                {!photo.preview && (
                  <MacrosPhotoPicker
                    isIconOnly
                    label={onPickSeveral ? 'Add photos' : 'Add photo'}
                    onPick={pickPhoto}
                    onPickMany={onPickSeveral ? handOver : undefined}
                  />
                )}
                <Button
                  variant="ghost"
                  className="px-3"
                  aria-label="Enter by hand"
                  onClick={() => setReview({ kind: 'manual' })}
                >
                  <PencilIcon aria-hidden />
                  By hand
                </Button>
                <Button
                  className="ml-auto px-3.5"
                  disabled={!canEstimate || isEstimating}
                  onClick={() => void estimate()}
                >
                  <SparklesIcon aria-hidden />
                  {isEstimating ? 'Counting…' : 'Count with AI'}
                </Button>
              </div>
            </div>
          </div>

          {recents.length > 0 && (
            <section aria-label="Eaten recently" className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">Eaten recently</h3>
              <div className="flex flex-wrap gap-2">
                {recents.map((food) => (
                  <button
                    key={food.name}
                    type="button"
                    onClick={() => {
                      setReview({ kind: 'recent', food })
                      setParts(food.parts ? [...food.parts] : null)
                    }}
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
          {/* Shown again once the AI has framed the food, to check or adjust before saving. */}
          {photo.preview && <MacrosThumbnailCrop photo={photo} />}
          {review.kind === 'ai' && (
            <EstimateCard
              estimate={review.estimate}
              eatenPercent={review.eatenPercent}
              onEaten={(eatenPercent) => setReview({ ...review, eatenPercent })}
              parts={parts ?? []}
              onParts={setParts}
            />
          )}
          {review.kind === 'manual' && <MacrosFoodKinds parts={parts ?? []} onChange={setParts} />}
          {dateKey !== today && (
            <p className="type-caption">Logging on {formatDay(dateKey, today)}.</p>
          )}
          <MacrosEntryForm
            key={formKey}
            numbersKey={numbersKey}
            initial={initial()}
            submitLabel="Save"
            onSubmit={save}
          >
            <Button
              type="button"
              variant="ghost"
              size="block"
              onClick={() => {
                setReview(null)
                setParts(null)
              }}
            >
              Back
            </Button>
          </MacrosEntryForm>
        </div>
      )}
    </Sheet>
  )
}
