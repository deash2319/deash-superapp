import Image from 'next/image'
import { cn } from '@/lib/utils'

type AlignerPhotoProps = { src: string | undefined; label: string; className?: string }

/** One photo, or a dashed box with its label when there is none. */
export const AlignerPhoto = ({ src, label, className }: AlignerPhotoProps) => (
  <div
    className={cn(
      'relative flex h-28 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg text-center text-sm font-bold',
      src ? 'bg-muted' : 'border-2 border-dashed border-primary bg-card text-muted-foreground',
      className,
    )}
  >
    {src ? (
      // Photos are private, signed addresses or local previews: nothing for the optimiser to cache.
      <Image src={src} alt={label} fill unoptimized className="object-cover" />
    ) : (
      <span>{label}</span>
    )}
  </div>
)
