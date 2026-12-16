'use client'

import { CameraIcon, ImagesIcon } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/lib/ui/button'

type PhotoPickerProps = {
  onPick: (file: File | undefined) => void
  /** Button words: "Take photo" and "Choose photo" by default. */
  takeLabel?: string
  chooseLabel?: string
}

/**
 * Take a meal photo with the camera, or choose one from the phone's photos. The second input
 * has no `capture`, so the phone offers its photo library instead of the camera.
 */
export const MacrosPhotoPicker = ({
  onPick,
  takeLabel = 'Take photo',
  chooseLabel = 'Choose photo',
}: PhotoPickerProps) => {
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const input = (ref: typeof camera, label: string, capture?: 'environment') => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      capture={capture}
      className="sr-only"
      tabIndex={-1}
      aria-label={label}
      onChange={(event) => {
        onPick(event.target.files?.[0])
        event.target.value = ''
      }}
    />
  )
  return (
    <div className="grid grid-cols-2 gap-2">
      {input(camera, 'Meal photo', 'environment')}
      {input(library, 'Meal photo from your photos')}
      <Button type="button" variant="secondary" onClick={() => camera.current?.click()}>
        <CameraIcon aria-hidden />
        {takeLabel}
      </Button>
      <Button type="button" variant="secondary" onClick={() => library.current?.click()}>
        <ImagesIcon aria-hidden />
        {chooseLabel}
      </Button>
    </div>
  )
}
