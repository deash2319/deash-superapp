'use client'

import { RepeatIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { AiConfidence, EstimateSource } from '../../domain/macros.constants'
import { toDateKey } from '../../domain/macros-day.entity'
import { mealForTime, type FoodEntry } from '../../domain/macros-food-entry.entity'
import {
  partsForName,
  withRememberedKinds,
  type FoodPart,
} from '../../domain/macros-food-part.entity'
import { partsOf } from '../../domain/macros-meal-estimate.entity'
import { scaleNutrition, type Nutrition } from '../../domain/macros-nutrition.entity'
import { estimateMealAction } from '../../server/macros.actions'
import { useMacrosPhoto } from '../hooks/use-macros-photo.hook'
import { MACROS_ERROR_COPY, useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEatenSlider } from './macros-eaten-slider.component'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'
import { arePickedKinds, MacrosFoodKinds, MacrosFoodParts } from './macros-food-parts.component'
import { MacrosPhotoPicker } from './macros-photo-picker.component'
import { MacrosThumbnailCrop } from './macros-thumbnail-crop.component'

type EntrySheetProps = { entry: FoodEntry | null; onClose: () => void }

/** Where the numbers stand: the whole food's estimate and how much of it was eaten. */
type Counted = {
  /** The whole portion's numbers; for an entry with no % eaten, what was logged. */
  full: Nutrition
  eatenPercent: number | null
  estimateSource: EstimateSource
  aiConfidence: AiConfidence | null
  /** Changes when the numbers are counted again, so the form refills them. */
  round: number
}

/**
 * An AI entry saved its numbers for the share eaten, so the whole portion is those numbers
 * scaled back up: the slider can come back without keeping the estimate itself.
 */
const countedFrom = (entry: FoodEntry): Counted => ({
  full:
    entry.eatenPercent !== null && entry.eatenPercent > 0
      ? scaleNutrition(entry.nutrition, 100 / entry.eatenPercent)
      : entry.nutrition,
  eatenPercent: entry.eatenPercent,
  estimateSource: entry.estimateSource,
  aiConfidence: entry.aiConfidence,
  round: 0,
})

const EntryEditor = ({ entry, onClose }: { entry: FoodEntry; onClose: () => void }) => {
  const { data, run } = useMacrosStore()
  const { isBusy, once } = useOneAtATime()
  const photo = useMacrosPhoto()
  const [counted, setCounted] = useState(() => countedFrom(entry))
  const [parts, setParts] = useState<FoodPart[]>(() => [...(entry.parts ?? [])])
  const [isCounting, setIsCounting] = useState(false)
  const [isChangingPhoto, setIsChangingPhoto] = useState(false)
  const nutrition =
    counted.eatenPercent === null
      ? counted.full
      : scaleNutrition(counted.full, counted.eatenPercent / 100)

  const countAgain = async () => {
    setIsCounting(true)
    try {
      const result = await estimateMealAction({ text: entry.name, photo: photo.photo })
      if (!result.ok) {
        toast.error(MACROS_ERROR_COPY[result.error])
        return
      }
      photo.frameFood(result.value.foodBox)
      setParts(withRememberedKinds(partsOf(result.value), partsForName(data.entries, entry.name)))
      setCounted((current) => ({
        full: result.value.nutrition,
        eatenPercent: 100,
        estimateSource: 'ai',
        aiConfidence: result.value.confidence,
        round: current.round + 1,
      }))
    } catch {
      toast.error(MACROS_ERROR_COPY['ai-failed'])
    } finally {
      setIsCounting(false)
    }
  }

  const logAgain = async () => {
    const now = new Date()
    const { name, note, eatenPercent, estimateSource, aiConfidence, photoPath } = entry
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: null,
          draft: {
            eatenOn: toDateKey(now),
            eatenAt: now,
            meal: mealForTime(now),
            name,
            nutrition: entry.nutrition,
            note,
            eatenPercent,
            estimateSource,
            aiConfidence,
            photoPath,
            parts: entry.parts ?? null,
          },
        }),
      `Logged ${name} again today`,
    )
    if (saved) onClose()
  }

  const save = async (values: EntryFormValues) => {
    const { eatenOn, eatenAt, photoPath } = entry
    const { eatenPercent, estimateSource, aiConfidence } = counted
    const saved = await run(
      (app) =>
        app.saveFoodEntry({
          id: entry.id,
          draft: {
            eatenOn,
            eatenAt,
            eatenPercent,
            estimateSource,
            aiConfidence,
            photoPath,
            parts: parts.length > 0 ? parts : null,
            ...values,
            note: values.note || null,
          },
          // A new photo's square becomes the thumbnail; without one the old photo stays.
          photo: photo.thumbnail(),
        }),
      'Saved',
    )
    if (saved) onClose()
  }

  const remove = async () => {
    const deleted = await run((app) => app.deleteFoodEntry(entry.id))
    if (!deleted) return
    onClose()
    toastWithUndo(
      `Deleted ${entry.name}`,
      () => void run((app) => app.restoreFoodEntry(entry.id), 'Put back'),
    )
  }

  const cancelPhoto = () => {
    photo.clear()
    setIsChangingPhoto(false)
  }

  return (
    <>
      {photo.preview ? (
        photo.isReading ? (
          <p role="status" className="type-caption">
            Reading the photo…
          </p>
        ) : (
          <MacrosThumbnailCrop photo={photo} onRemove={cancelPhoto} />
        )
      ) : (
        <div className="flex items-center gap-3">
          {entry.photoUrl && (
            // A signed Supabase address; next/image would need its host set up for thumbnails.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={entry.photoUrl}
              alt={`Photo of ${entry.name}`}
              className="aspect-square w-28 shrink-0 rounded-lg object-cover"
            />
          )}
          {!isChangingPhoto && (
            <Button type="button" variant="secondary" onClick={() => setIsChangingPhoto(true)}>
              {entry.photoPath ? 'Change photo' : 'Add a photo'}
            </Button>
          )}
        </div>
      )}
      {isChangingPhoto && !photo.preview && (
        <MacrosPhotoPicker onPick={(file) => void photo.pick(file)} />
      )}
      {photo.error && (
        <p role="alert" className="text-sm text-destructive">
          {photo.error}
        </p>
      )}
      {(photo.photo || entry.estimateSource === 'ai') && (
        <Button
          type="button"
          variant="secondary"
          disabled={isCounting || photo.isReading}
          onClick={() => void countAgain()}
        >
          <SparklesIcon aria-hidden />
          {isCounting
            ? 'Counting…'
            : photo.photo
              ? 'Count the new photo with AI'
              : 'Count again with AI'}
        </Button>
      )}
      {counted.eatenPercent !== null && (
        <MacrosEatenSlider
          value={counted.eatenPercent}
          onChange={(eatenPercent) => setCounted((current) => ({ ...current, eatenPercent }))}
        />
      )}
      {arePickedKinds(parts) ? (
        <MacrosFoodKinds parts={parts} onChange={setParts} />
      ) : (
        <MacrosFoodParts
          parts={parts}
          onChange={setParts}
          factor={(counted.eatenPercent ?? 100) / 100}
        />
      )}
      <MacrosEntryForm
        numbersKey={`${counted.round}-${counted.eatenPercent ?? 'all'}`}
        initial={{ name: entry.name, meal: entry.meal, nutrition, note: entry.note ?? '' }}
        submitLabel="Save"
        isBusy={isBusy}
        onSubmit={async (values) => {
          await once(() => save(values))
        }}
      >
        <Button
          type="button"
          variant="secondary"
          size="block"
          disabled={isBusy}
          onClick={() => void once(logAgain)}
        >
          <RepeatIcon aria-hidden />
          Log again today
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="block"
          disabled={isBusy}
          onClick={() => void once(remove)}
        >
          <Trash2Icon aria-hidden />
          Delete
        </Button>
      </MacrosEntryForm>
    </>
  )
}

/**
 * One logged food: its photo (change it, adjust its thumbnail, count it again with AI), how much
 * was eaten, the numbers to change, Log again (now, for a meal eaten often) and Delete, which
 * can be undone from the toast.
 */
export const MacrosEntrySheet = ({ entry, onClose }: EntrySheetProps) => (
  <Sheet
    open={entry !== null}
    onOpenChange={(open) => !open && onClose()}
    title="Edit food"
    description={
      entry?.estimateSource === 'ai' ? 'These numbers started as an AI estimate.' : undefined
    }
  >
    {/* Keyed so each food starts fresh: its own numbers, % eaten and no new photo. */}
    {entry && <EntryEditor key={entry.id} entry={entry} onClose={onClose} />}
  </Sheet>
)
