import Image from 'next/image'
import { cn } from '@/lib/utils'

type AlignerPhotoProps = {
  src: string | undefined
  label: string
  className?: string
  /** `cover` fills the box and crops; `contain` shows the whole photo, as when it is opened. */
  fit?: 'cover' | 'contain'
}

/**
 * One photo, or a dashed box with its label when there is none. It has no width or growth of its
 * own: callers size it, because `flex-1` here squashed it to no height inside a column.
 */
export const AlignerPhoto = ({ src, label, className, fit = 'cover' }: AlignerPhotoProps) => (
  <div
    className={cn(
      'relative flex h-28 min-w-0 items-center justify-center overflow-hidden rounded-lg text-center text-sm font-bold',
      src ? 'bg-muted' : 'border-2 border-dashed border-primary bg-card text-muted-foreground',
      className,
    )}
  >
    {src ? (
      // Photos are private, signed addresses or local previews: nothing for the optimiser to cache.
      <Image
        src={src}
        alt={label}
        fill
        unoptimized
        className={fit === 'cover' ? 'object-cover' : 'object-contain'}
      />
    ) : (
      <span>{label}</span>
    )}
  </div>
)
