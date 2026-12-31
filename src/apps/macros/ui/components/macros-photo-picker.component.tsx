'use client'

import { CameraIcon } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/lib/ui/button'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'

type PhotoPickerProps = {
  onPick: (file: File) => void
  /** With it, more than one photo can be picked; two or more go here instead of to `onPick`. */
  onPickMany?: (files: File[]) => void
  /** The button's words. */
  label?: string
  className?: string
}

/**
 * The one way to add a meal photo (feedback of 31 Dec). The input has no `capture`, so the phone
 * shows its own menu: take a photo, or pick from the library. Our own camera and library buttons
 * only repeated that menu.
 */
export const MacrosPhotoPicker = ({
  onPick,
  onPickMany,
  label = 'Photo',
  className,
}: PhotoPickerProps) => {
  const input = useRef<HTMLInputElement>(null)
  const pickAll = (files: File[]) => {
    const [first] = files
    if (files.length > 1) onPickMany?.(files)
    else if (first) onPick(first)
  }
  return (
    <>
      <PhotoFileInput
        ref={input}
        label="Meal photo"
        onPick={(file) => file && onPick(file)}
        onPickMany={onPickMany ? pickAll : undefined}
      />
      <Button
        type="button"
        variant="secondary"
        className={className}
        onClick={() => input.current?.click()}
      >
        <CameraIcon aria-hidden />
        {label}
      </Button>
    </>
  )
}
