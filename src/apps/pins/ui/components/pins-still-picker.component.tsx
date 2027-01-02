'use client'

import { ImagePlusIcon } from 'lucide-react'
import { useRef } from 'react'
import { shrinkPhoto } from '@/lib/photo/photo-shrink'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { Place } from '../../domain/pins-place.entity'
import { coverOf, type ShownStill } from '../../domain/pins-still.entity'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { PinsPhoto } from './pins-photo.component'

/** Enough for a phone's whole screen, and under the bucket's 500 KB. */
export const PHOTO_SIZE = {
  maxSide: 1600,
  maxBase64: 600_000,
  fallbackSide: 1200,
  quality: 0.78,
} as const

type PinsStillPickerProps = { place: Place; stills: readonly ShownStill[] }

/** A place's photos to pick its cover from, and a way to add one of our own. */
export const PinsStillPicker = ({ place, stills }: PinsStillPickerProps) => {
  const { run } = usePinsStore()
  const { isBusy, once } = useOneAtATime()
  const input = useRef<HTMLInputElement>(null)
  const chosen = coverOf(place, stills)?.id

  const choose = (stillId: string) =>
    void run((app) => app.chooseCover({ placeId: place.id, stillId }), {
      show: (data) => ({
        ...data,
        places: data.places.map((other) =>
          other.id === place.id ? { ...other, coverStillId: stillId } : other,
        ),
      }),
    })

  const add = (file: File | undefined) => {
    if (!file) return
    void once(async () => {
      const url = URL.createObjectURL(file)
      try {
        const photo = await shrinkPhoto(url, PHOTO_SIZE)
        await run((app) => app.addOwnPhoto({ placeId: place.id, photo }))
      } catch {
        toast.error('That photo could not be read. Try another.')
      } finally {
        URL.revokeObjectURL(url)
      }
    })
  }

  return (
    <div role="group" aria-label="Cover" className="flex gap-2 overflow-x-auto py-1">
      {stills.map((still, index) => (
        <button
          key={still.id}
          type="button"
          aria-label={`Photo ${index + 1}`}
          aria-pressed={still.id === chosen}
          onClick={() => choose(still.id)}
          className="shrink-0 border-2 border-transparent p-0.5 opacity-60 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-foreground aria-pressed:opacity-100"
        >
          <PinsPhoto src={still.src} className="h-20 w-14" />
        </button>
      ))}
      <button
        type="button"
        aria-label="Add a photo"
        disabled={isBusy}
        onClick={() => input.current?.click()}
        className="flex h-[5.5rem] w-[3.875rem] shrink-0 items-center justify-center border border-input text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <ImagePlusIcon aria-hidden className="size-5" />
      </button>
      <PhotoFileInput ref={input} label={`Photo of ${place.name}`} onPick={add} />
    </div>
  )
}
