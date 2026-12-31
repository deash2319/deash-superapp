import { useCallback, useEffect, useRef, useState } from 'react'
import { loadImage, shrinkImage, squareJpeg } from '@/lib/photo/photo-shrink'
import { readPhotoTakenAt } from '@/lib/photo/photo-taken-at'
import type { AiConfidence } from '../../domain/macros.constants'
import type { DateKey } from '../../domain/macros-day.entity'
import type { FoodPart } from '../../domain/macros-food-part.entity'
import { partsOf } from '../../domain/macros-meal-estimate.entity'
import { mealForTime } from '../../domain/macros-food-entry.entity'
import { BATCH_PHOTOS_MAX, photoBatchDay } from '../../domain/macros-photo-batch.entity'
import {
  centerCrop,
  cropAroundBox,
  type FoodBox,
  type PhotoSize,
} from '../../domain/macros-thumbnail.entity'
import { estimateMealAction } from '../../server/macros.actions'
import type { MealDescription, MealThumbnail } from '../../server/macros.container'
import type { EntryFormValues } from '../components/macros-entry-form.component'
import { MACROS_ERROR_COPY } from './use-macros-store.hook'
import { THUMB_SIDE } from './use-macros-photo.hook'

type MealPhoto = NonNullable<MealDescription['photo']>

/** Same sizes as a single photo: small enough to send fast, big enough to recognise food. */
const SHRINK = { maxSide: 1024, maxBase64: 900_000, fallbackSide: 768 }

export type BatchStatus = 'waiting' | 'counting' | 'ready' | 'failed'

/** One photo of the batch, as the sheet shows it. */
export type BatchRow = {
  key: string
  preview: string
  status: BatchStatus
  /** Filled in by the AI once counted, then editable with More. */
  values: EntryFormValues | null
  eatenOn: DateKey | null
  eatenAt: Date | null
  confidence: AiConfidence | null
  /** What the AI saw the meal was made of. */
  parts: FoodPart[] | null
  error: string | null
}

/** What stays out of React state: the file, the loaded image and where the food is in it. */
type Held = {
  file: File
  image?: HTMLImageElement
  size?: PhotoSize
  photo?: MealPhoto
  foodBox: FoodBox | null
}

type BatchOptions = { openedFor: DateKey; today: DateKey; oldest: DateKey }

const READ_ERROR = 'Could not read or count that photo. Try again.'

/**
 * Several meal photos at once (feedback of 21 Dec). Each photo is read and sent to the AI one at
 * a time, in the order picked, because the free tier allows only a few calls a minute. Each comes
 * back with a name, a meal from the time it was taken and the numbers, all editable, and can be
 * retried or removed. Nothing is saved here; the sheet saves the ready ones.
 */
export const useMacrosPhotoBatch = ({ openedFor, today, oldest }: BatchOptions) => {
  const [rows, setRows] = useState<BatchRow[]>([])
  const [skipped, setSkipped] = useState(0)
  const held = useRef(new Map<string, Held>())
  const queue = useRef<Promise<void>>(Promise.resolve())
  const nextKey = useRef(0)
  const options = useRef({ openedFor, today, oldest })
  useEffect(() => {
    options.current = { openedFor, today, oldest }
  }, [openedFor, today, oldest])

  const update = useCallback((key: string, patch: Partial<BatchRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }, [])

  const count = useCallback(
    async (key: string, preview: string) => {
      const item = held.current.get(key)
      // Removed while it waited its turn.
      if (!item) return
      update(key, { status: 'counting', error: null })
      try {
        if (!item.image || !item.photo || !item.size) {
          const image = await loadImage(preview)
          item.image = image
          item.size = { width: image.naturalWidth, height: image.naturalHeight }
          item.photo = shrinkImage(image, SHRINK)
        }
        const takenAt = await readPhotoTakenAt(item.file, new Date())
        const day = photoBatchDay({ ...options.current, takenAt, now: new Date() })
        const result = await estimateMealAction({ text: '', photo: item.photo })
        if (!held.current.has(key)) return
        if (!result.ok) {
          update(key, { status: 'failed', error: MACROS_ERROR_COPY[result.error] })
          return
        }
        item.foodBox = result.value.foodBox
        update(key, {
          status: 'ready',
          values: {
            name: result.value.name,
            meal: mealForTime(day.eatenAt),
            nutrition: result.value.nutrition,
            note: '',
          },
          eatenOn: day.eatenOn,
          eatenAt: day.eatenAt,
          confidence: result.value.confidence,
          parts: partsOf(result.value),
        })
      } catch {
        update(key, { status: 'failed', error: READ_ERROR })
      }
    },
    [update],
  )

  const enqueue = useCallback(
    (key: string, preview: string) => {
      queue.current = queue.current.then(() => count(key, preview))
    },
    [count],
  )

  /** Adds the picked photos, up to the batch limit, and starts counting them in turn. */
  const add = useCallback(
    (files: File[]) => {
      const room = Math.max(0, BATCH_PHOTOS_MAX - held.current.size)
      const taken = files.slice(0, room)
      setSkipped(files.length - taken.length)
      const added = taken.map((file): BatchRow => {
        nextKey.current += 1
        const key = `batch-${nextKey.current}`
        held.current.set(key, { file, foodBox: null })
        return {
          key,
          preview: URL.createObjectURL(file),
          status: 'waiting',
          values: null,
          eatenOn: null,
          eatenAt: null,
          confidence: null,
          parts: null,
          error: null,
        }
      })
      setRows((current) => [...current, ...added])
      for (const row of added) enqueue(row.key, row.preview)
    },
    [enqueue],
  )

  const retry = useCallback(
    (row: BatchRow) => {
      update(row.key, { status: 'waiting', error: null })
      enqueue(row.key, row.preview)
    },
    [enqueue, update],
  )

  const remove = useCallback((key: string) => {
    held.current.delete(key)
    setRows((current) => {
      const gone = current.find((row) => row.key === key)
      if (gone) URL.revokeObjectURL(gone.preview)
      return current.filter((row) => row.key !== key)
    })
  }, [])

  const edit = useCallback(
    (key: string, values: EntryFormValues) => update(key, { values }),
    [update],
  )

  /** The square thumbnail, framed on the food the AI found, or the middle of the photo. */
  const thumbnail = useCallback((key: string): MealThumbnail | null => {
    const item = held.current.get(key)
    if (!item?.image || !item.size) return null
    const crop = item.foodBox ? cropAroundBox(item.foodBox, item.size) : centerCrop(item.size)
    return squareJpeg(item.image, crop, THUMB_SIDE, 0.7)
  }, [])

  const clear = useCallback(() => {
    held.current.clear()
    setSkipped(0)
    setRows((current) => {
      for (const row of current) URL.revokeObjectURL(row.preview)
      return []
    })
  }, [])

  // Object URLs hold the photos in memory until revoked.
  const latest = useRef(rows)
  useEffect(() => {
    latest.current = rows
  }, [rows])
  useEffect(
    () => () => {
      for (const row of latest.current) URL.revokeObjectURL(row.preview)
    },
    [],
  )

  const isBusy = rows.some((row) => row.status === 'waiting' || row.status === 'counting')
  const ready = rows.filter((row) => row.status === 'ready' && row.values !== null)
  const isFull = rows.length >= BATCH_PHOTOS_MAX

  return { rows, ready, isBusy, isFull, skipped, add, retry, remove, edit, thumbnail, clear }
}

export type MacrosPhotoBatch = ReturnType<typeof useMacrosPhotoBatch>
