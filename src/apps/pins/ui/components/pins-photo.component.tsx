'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

type PinsPhotoProps = {
  src: string | null | undefined
  /** What it shows, or empty when the words beside it say so. */
  alt?: string
  className?: string
  /** The large photo on a screen should not wait its turn. */
  isFirst?: boolean
}

/** A photo that fills its box. With none, or one that will not load, the box is a quiet tone. */
export const PinsPhoto = ({ src, alt = '', className, isFirst = false }: PinsPhotoProps) => {
  const [broken, setBroken] = useState<string | null>(null)
  const isShown = Boolean(src) && broken !== src
  return (
    <span className={cn('block overflow-hidden bg-muted', className)}>
      {isShown && (
        // Signed addresses of photos that are already small: next/image would add nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src ?? undefined}
          alt={alt}
          loading={isFirst ? 'eager' : 'lazy'}
          draggable={false}
          className="size-full object-cover"
          onError={() => setBroken(src ?? null)}
        />
      )}
    </span>
  )
}
