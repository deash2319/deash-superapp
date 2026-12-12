'use client'

import { useState, type FormEvent } from 'react'
import { NOTE_MAX_LENGTH, PHOTO_ANGLES } from '../../domain/aligner.constants'
import {
  photoNoteSchema,
  type PhotoAngle,
  type PhotoCheckin,
} from '../../domain/aligner-photo-checkin.entity'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerPhoto } from './aligner-photo.component'
import { angleLabel } from './aligner-photo-strip.component'

/** The check-in being edited, or a new one for the given day. */
export type CheckinSheetTarget = { checkin: PhotoCheckin | null; takenOn: string; title: string }

type AlignerCheckinSheetProps = { target: CheckinSheetTarget | null; onClose: () => void }

/** Pick or retake the week's three photos and add a note. */
export const AlignerCheckinSheet = ({ target, onClose }: AlignerCheckinSheetProps) => {
  const { data, dispatch } = useAlignerStore()
  const [picked, setPicked] = useState<Partial<Record<PhotoAngle, string>>>({})
  const [error, setError] = useState('')

  const close = () => {
    setPicked({})
    setError('')
    onClose()
  }

  const shownPhoto = (angle: PhotoAngle) => {
    const path = target?.checkin?.photos[angle]
    return picked[angle] ?? (path ? data.photoUrls[path] : undefined)
  }

  const pick = (angle: PhotoAngle, file: File | undefined) => {
    if (!file) return
    // A preview address for now; uploading to the private bucket comes with the Supabase wiring.
    setPicked((current) => ({ ...current, [angle]: URL.createObjectURL(file) }))
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    if (!PHOTO_ANGLES.some((angle) => shownPhoto(angle))) {
      return setError('Add at least one photo.')
    }
    const note = photoNoteSchema.safeParse(new FormData(event.currentTarget).get('note') ?? '')
    if (!note.success) return setError(`Keep the note under ${NOTE_MAX_LENGTH} characters.`)
    dispatch({
      type: 'saveCheckin',
      draft: {
        id: target.checkin?.id ?? null,
        takenOn: target.takenOn,
        note: note.data,
        newPhotos: picked,
      },
    })
    toast('Photos saved')
    close()
  }

  const remove = () => {
    const id = target?.checkin?.id
    if (!id || !window.confirm('Delete these photos?')) return
    dispatch({ type: 'deleteCheckin', id })
    toast('Deleted')
    close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={target?.title ?? 'Photos'}
      description="Left, front and right, with your aligners in."
    >
      {target && (
        <form key={target.checkin?.id ?? 'new'} onSubmit={save} className="flex flex-col gap-4">
          <div className="flex gap-2">
            {PHOTO_ANGLES.map((angle) => (
              <label key={angle} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1">
                <AlignerPhoto src={shownPhoto(angle)} label={angleLabel(angle)} />
                <span className="text-center type-caption">
                  {shownPhoto(angle) ? `Retake ${angle}` : `Add ${angle}`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  aria-label={`${angleLabel(angle)} photo`}
                  onChange={(event) => pick(angle, event.target.files?.[0])}
                />
              </label>
            ))}
          </div>
          <label className="flex flex-col gap-1.5 type-caption">
            Note (optional)
            <textarea
              name="note"
              rows={2}
              maxLength={NOTE_MAX_LENGTH}
              defaultValue={target.checkin?.note ?? ''}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block">
            Save photos
          </Button>
          {target.checkin && (
            <Button type="button" variant="ghost" className="text-destructive" onClick={remove}>
              Delete photos
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
