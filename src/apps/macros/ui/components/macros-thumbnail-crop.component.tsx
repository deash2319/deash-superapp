'use client'

import { CropIcon, XIcon } from 'lucide-react'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { Button } from '@/lib/ui/button'
import {
  MAX_ZOOM,
  moveCrop,
  zoomCrop,
  zoomOf,
  type Crop,
} from '../../domain/macros-thumbnail.entity'
import type { CropSource, MacrosPhoto } from '../hooks/use-macros-photo.hook'

const SOURCE_COPY: Record<CropSource, string> = {
  centre: 'Thumbnail: the middle of the photo.',
  ai: 'Thumbnail: framed on the food by AI.',
  you: 'Thumbnail: your choice.',
}

type Drag = { pointerX: number; pointerY: number; crop: Crop; width: number }

type ThumbnailCropProps = {
  photo: Pick<MacrosPhoto, 'preview' | 'size' | 'crop' | 'cropSource' | 'setCrop'>
  /** Takes the photo off; no button when left out. */
  onRemove?: () => void
}

/**
 * The square kept as a meal's thumbnail, shown over the photo. "Adjust thumbnail" opens it larger:
 * drag to move it, and the slider zooms in. Nothing is drawn until the meal is saved.
 */
export const MacrosThumbnailCrop = ({ photo, onRemove }: ThumbnailCropProps) => {
  const id = useId()
  const [isAdjusting, setIsAdjusting] = useState(false)
  const drag = useRef<Drag | null>(null)
  const { preview, size, crop } = photo
  if (!preview || !size || !crop) return null

  // The photo placed so that only the square shows, as shares of the frame (it is square).
  const scale = 100 / crop.size
  const picture = {
    width: `${size.width * scale}%`,
    left: `${-crop.x * scale}%`,
    top: `${-crop.y * scale}%`,
  }

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!isAdjusting) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const width = event.currentTarget.getBoundingClientRect().width || 1
    drag.current = { pointerX: event.clientX, pointerY: event.clientY, crop, width }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current
    if (!from) return
    // Screen pixels to photo pixels; the photo moves with the finger, so the square goes the other way.
    const ratio = from.crop.size / from.width
    const dx = (from.pointerX - event.clientX) * ratio
    const dy = (from.pointerY - event.clientY) * ratio
    photo.setCrop(moveCrop(from.crop, dx, dy, size))
  }
  const end = () => {
    drag.current = null
  }

  return (
    <section aria-label="Thumbnail" className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <div
          role={isAdjusting ? 'application' : undefined}
          aria-label={isAdjusting ? 'Drag to move the thumbnail' : undefined}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          className={`relative aspect-square shrink-0 touch-none overflow-hidden rounded-lg bg-card ${
            isAdjusting ? 'w-full max-w-xs cursor-grab ring-3 ring-ring/50' : 'w-28'
          }`}
        >
          {/* A local preview of the picked photo; next/image cannot show blob: addresses. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Thumbnail of the meal"
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
            style={picture}
          />
        </div>
        {!isAdjusting && (
          <div className="flex flex-1 flex-col items-start gap-2">
            <p className="type-caption">{SOURCE_COPY[photo.cropSource]}</p>
            <Button type="button" variant="secondary" onClick={() => setIsAdjusting(true)}>
              <CropIcon aria-hidden />
              Adjust thumbnail
            </Button>
            {onRemove && (
              <Button type="button" variant="ghost" onClick={onRemove}>
                <XIcon aria-hidden />
                Remove photo
              </Button>
            )}
          </div>
        )}
      </div>
      {isAdjusting && (
        <div className="flex flex-col gap-2">
          <label htmlFor={id} className="text-sm font-medium">
            Zoom
          </label>
          <input
            id={id}
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.1}
            value={zoomOf(crop, size)}
            onChange={(change) => photo.setCrop(zoomCrop(crop, Number(change.target.value), size))}
            className="h-11 w-full cursor-pointer accent-primary"
          />
          <p className="type-caption">Drag the photo to move what the square shows.</p>
          <Button type="button" onClick={() => setIsAdjusting(false)}>
            Done
          </Button>
        </div>
      )}
    </section>
  )
}
