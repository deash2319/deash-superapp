'use client'

import { ImagesIcon } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { NOTE_MAX_LENGTH, PHOTO_ANGLES } from '../../domain/aligner.constants'
import { formatDay } from '../../domain/aligner-day.entity'
import {
  albumDayToOffer,
  fromTakenOn,
  photoNoteSchema,
  photoPathsOf,
  type PhotoAngle,
  type PhotoCheckin,
} from '../../domain/aligner-photo-checkin.entity'
import { weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { readPhotoTakenAt } from '@/lib/photo/photo-taken-at'
import { Button } from '@/lib/ui/button'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { CheckinDraft } from '../../server/aligner.container'
import { alignerChanges } from '../../server/aligner.container'
import { useAlignerPhotoUrls, useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerPhoto } from './aligner-photo.component'
import { AlignerPhotoDate } from './aligner-photo-date.component'
import { angleLabel } from './aligner-photo-strip.component'

/** The check-in being edited, or a new one for the given day. */
export type CheckinSheetTarget = { checkin: PhotoCheckin | null; takenOn: string; title: string }

/** A photo picked on this phone, and the address its preview shows from. */
type PickedPhoto = { file: File; preview: string }

/** What was decided about an album photo taken on an earlier day: ask, use that day, or not. */
type PhotoDay = 'ask' | 'use' | 'keep'

type AlignerCheckinSheetProps = { target: CheckinSheetTarget | null; onClose: () => void }

/**
 * Take or retake the week's three photos with the camera, or pick them from the phone's album,
 * and add a note. An album photo taken on an earlier day offers to save a new check-in for that
 * day, so it lands in the right week.
 */
export const AlignerCheckinSheet = ({ target, onClose }: AlignerCheckinSheetProps) => {
  const { data, run } = useAlignerStore()
  const { isBusy, once } = useOneAtATime()
  const photoUrls = useAlignerPhotoUrls(target?.checkin ? photoPathsOf([target.checkin]) : [])
  const [picked, setPicked] = useState<Partial<Record<PhotoAngle, PickedPhoto>>>({})
  const [error, setError] = useState('')
  // The first album photo picked dates the set; camera shots are taken now and say nothing.
  const [albumTakenAt, setAlbumTakenAt] = useState<Date | null>(null)
  const [photoDay, setPhotoDay] = useState<PhotoDay>('ask')
  const albumInputs = useRef<Partial<Record<PhotoAngle, HTMLInputElement | null>>>({})

  // Only a new check-in can move day; a saved one keeps the day it was saved for.
  const albumDay =
    target && !target.checkin && data.treatment
      ? albumDayToOffer({
          takenAt: albumTakenAt,
          takenOn: target.takenOn,
          startedAt: data.treatment.startedAt,
        })
      : null
  const albumWeek =
    albumDay && data.treatment ? weekOfTreatment(data.treatment, fromTakenOn(albumDay)) : null
  const takenOn = albumDay && photoDay === 'use' ? albumDay : target?.takenOn

  const close = () => {
    setPicked({})
    setError('')
    setAlbumTakenAt(null)
    setPhotoDay('ask')
    onClose()
  }

  const shownPhoto = (angle: PhotoAngle) => {
    const path = target?.checkin?.photos[angle]
    return picked[angle]?.preview ?? (path ? photoUrls[path] : undefined)
  }

  /** A saved photo counts even while its address is still loading. */
  const hasPhoto = (angle: PhotoAngle) =>
    picked[angle] !== undefined || Boolean(target?.checkin?.photos[angle])

  const pick = (angle: PhotoAngle, file: File | undefined) => {
    if (!file) return
    setPicked((current) => ({ ...current, [angle]: { file, preview: URL.createObjectURL(file) } }))
  }

  const pickFromAlbum = async (angle: PhotoAngle, file: File | undefined) => {
    if (!file) return
    pick(angle, file)
    if (albumTakenAt) return
    setAlbumTakenAt(await readPhotoTakenAt(file, new Date()))
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    if (!PHOTO_ANGLES.some(hasPhoto)) {
      return setError('Add at least one photo.')
    }
    const note = String(new FormData(event.currentTarget).get('note') ?? '')
    if (!photoNoteSchema.safeParse(note).success) {
      return setError(`Keep the note under ${NOTE_MAX_LENGTH} characters.`)
    }
    const newPhotos: CheckinDraft['newPhotos'] = {}
    PHOTO_ANGLES.forEach((angle) => {
      const photo = picked[angle]
      if (photo) newPhotos[angle] = photo.file
    })
    const draft = {
      id: target.checkin?.id ?? null,
      takenOn: takenOn ?? target.takenOn,
      note,
      newPhotos,
    }
    if (
      await once(() =>
        run((app) => app.saveCheckin(draft), 'Photos saved', alignerChanges.saveCheckin()),
      )
    ) {
      close()
    }
  }

  const remove = async () => {
    const id = target?.checkin?.id
    if (!id || !window.confirm('Delete these photos?')) return
    if (
      await once(() =>
        run((app) => app.deleteCheckin(id), 'Deleted', alignerChanges.deleteCheckin(id)),
      )
    ) {
      close()
    }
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
              <div key={angle} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <label className="flex cursor-pointer flex-col gap-1">
                  <AlignerPhoto src={shownPhoto(angle)} label={angleLabel(angle)} />
                  <span className="text-center type-caption">
                    {shownPhoto(angle) ? `Retake ${angle}` : `Add ${angle}`}
                  </span>
                  <PhotoFileInput
                    label={`${angleLabel(angle)} photo`}
                    capture="environment"
                    onPick={(file) => pick(angle, file)}
                  />
                </label>
                <PhotoFileInput
                  ref={(input) => {
                    albumInputs.current[angle] = input
                  }}
                  label={`${angleLabel(angle)} photo from your album`}
                  onPick={(file) => void pickFromAlbum(angle, file)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="h-9 gap-1 px-2 text-sm [&_svg]:size-4"
                  aria-label={`Pick ${angle} from album`}
                  onClick={() => albumInputs.current[angle]?.click()}
                >
                  <ImagesIcon aria-hidden />
                  Album
                </Button>
              </div>
            ))}
          </div>
          {albumDay && albumWeek !== null && photoDay === 'ask' && (
            <AlignerPhotoDate
              day={formatDay(fromTakenOn(albumDay))}
              week={albumWeek}
              onUse={() => setPhotoDay('use')}
              onKeep={() => setPhotoDay('keep')}
            />
          )}
          {albumDay && albumWeek !== null && photoDay === 'use' && (
            <p className="type-caption">
              Saving for {formatDay(fromTakenOn(albumDay))}, week {albumWeek}.
            </p>
          )}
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
          <Button type="submit" size="block" disabled={isBusy}>
            Save photos
          </Button>
          {target.checkin && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete photos
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
