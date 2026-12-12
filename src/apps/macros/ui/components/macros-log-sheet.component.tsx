'use client'

import { CameraIcon, PencilIcon, SparklesIcon, XIcon } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import {
  DESCRIPTION_MAX_LENGTH,
  PORTION_LABELS,
  PORTIONS,
  RECENT_FOODS_LIMIT,
  type Portion,
} from '../../domain/macros.constants'
import { mealForTime, recentFoods, type RecentFood } from '../../domain/macros-food-entry.entity'
import { estimateForPortion, type MealEstimate } from '../../domain/macros-meal-estimate.entity'
import { ZERO_NUTRITION } from '../../domain/macros-nutrition.entity'
import type { DateKey } from '../../domain/macros-day.entity'
import { estimateMealAction } from '../../server/macros.actions'
import { useMacrosPhoto } from '../hooks/use-macros-photo.hook'
import { MACROS_ERROR_COPY, useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'

/** Where the numbers on the form came from. */
type Review =
  | { kind: 'manual' }
  | { kind: 'recent'; food: RecentFood }
  | { kind: 'ai'; estimate: MealEstimate; portion: Portion }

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
  portion: Portion
  onPortion: (portion: Portion) => void
}

const EstimateCard = ({ estimate, portion, onPortion }: EstimateCardProps) => {
  const scaled = estimateForPortion(estimate, portion)
  return (
    <section aria-label="AI estimate" className="flex flex-col gap-3 rounded-lg bg-secondary p-4">
      <p className="font-semibold">
        {estimate.name} · about {kcal(scaled.nutrition.calories)} kcal
      </p>
      <p className="text-sm text-muted-foreground">
        Likely {kcal(scaled.caloriesLow)} to {kcal(scaled.caloriesHigh)}.{' '}
        {estimate.checkTip || 'Check the portion:'}
      </p>
      <div role="group" aria-label="Portion" className="grid grid-cols-3 gap-2">
        {PORTIONS.map((option) => (
          <Button
            key={option}
            type="button"
            variant={option === portion ? 'primary' : 'secondary'}
            aria-pressed={option === portion}
            onClick={() => onPortion(option)}
          >
            {PORTION_LABELS[option]}
          </Button>
        ))}
      </div>
      {estimate.items.length > 1 && (
        <ul className="type-caption">
          {estimate.items.map((item) => (
            <li key={item.name}>
              {item.name}: about {kcal(item.calories)} kcal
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
}

/** Log a food: describe it or snap it for an AI estimate, pick a recent one, or type it in. */
export const MacrosLogSheet = ({ open, onOpenChange, dateKey }: LogSheetProps) => {
  const { data, run } = useMacrosStore()
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [isEstimating, setIsEstimating] = useState(false)
  const photo = useMacrosPhoto()
  const recents = recentFoods(data.entries, RECENT_FOODS_LIMIT)

  const reset = () => {
    setText('')
    setReview(null)
    photo.clear()
  }
  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) reset()
  }

  const estimate = async () => {
    setIsEstimating(true)
    try {
      const result = await estimateMealAction({ text, photo: photo.photo })
      if (result.ok) setReview({ kind: 'ai', estimate: result.value, portion: 'regular' })
      else toast.error(MACROS_ERROR_COPY[result.error])
    } catch {
      toast.error(MACROS_ERROR_COPY['ai-failed'])
    } finally {
      setIsEstimating(false)
    }
  }

  const now = new Date()
  const initial = (): EntryFormValues => {
    const meal = mealForTime(now)
    if (review?.kind === 'ai') {
      const { nutrition } = estimateForPortion(review.estimate, review.portion)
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
            portion: review.portion,
            estimateSource: 'ai' as const,
            aiConfidence: review.estimate.confidence,
          }
        : review?.kind === 'recent'
          ? {
              portion: review.food.portion,
              estimateSource: review.food.estimateSource,
              aiConfidence: review.food.aiConfidence,
            }
          : { portion: null, estimateSource: 'manual' as const, aiConfidence: null }
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: null,
          draft: {
            ...source,
            eatenOn: dateKey,
            eatenAt: eatenAtFor(dateKey, now),
            meal: values.meal,
            name: values.name,
            nutrition: values.nutrition,
            note: values.note || null,
          },
        }),
      `Logged ${values.name}`,
    )
    if (saved) close(false)
  }

  const canEstimate = (text.trim().length > 0 || photo.photo !== null) && !photo.isReading
  const formKey = review?.kind === 'ai' ? `ai-${review.portion}` : (review?.kind ?? 'none')

  return (
    <Sheet open={open} onOpenChange={close} title="Log food">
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
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            aria-label="Meal photo"
            onChange={(event) => void photo.pick(event.target.files?.[0])}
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
            <Button variant="secondary" size="block" onClick={() => fileInput.current?.click()}>
              <CameraIcon aria-hidden />
              Add a photo
            </Button>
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
              portion={review.portion}
              onPortion={(portion) => setReview({ ...review, portion })}
            />
          )}
          <MacrosEntryForm
            key={formKey}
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
