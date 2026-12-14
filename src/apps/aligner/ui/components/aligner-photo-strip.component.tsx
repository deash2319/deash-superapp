import { PHOTO_ANGLES } from '../../domain/aligner.constants'
import type { PhotoCheckin } from '../../domain/aligner-photo-checkin.entity'
import { AlignerPhoto } from './aligner-photo.component'

type AlignerPhotoStripProps = {
  checkin: PhotoCheckin | undefined
  photoUrls: Record<string, string>
}

export const angleLabel = (angle: string) => angle.charAt(0).toUpperCase() + angle.slice(1)

/** A week's left, front and right photos side by side. */
export const AlignerPhotoStrip = ({ checkin, photoUrls }: AlignerPhotoStripProps) => (
  <div className="mt-2 flex gap-2">
    {PHOTO_ANGLES.map((angle) => {
      const path = checkin?.photos[angle]
      return (
        <AlignerPhoto
          key={angle}
          src={path ? photoUrls[path] : undefined}
          label={angleLabel(angle)}
          className="flex-1"
        />
      )
    })}
  </div>
)
