'use client'

import { useState } from 'react'

type NookPictureProps = { src: string | null | undefined; className?: string }

/** A cover's picture, which takes itself away when it will not load, showing what is under it. */
export const NookPicture = ({ src, className }: NookPictureProps) => {
  const [isBroken, setIsBroken] = useState(false)
  if (!src || isBroken) return null
  return (
    // Signed addresses and other sites' covers, already small: next/image would add nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={className} onError={() => setIsBroken(true)} />
  )
}
