'use client'

import { CameraIcon, ImagesIcon } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/lib/ui/button'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'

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
  return (
    <div className="grid grid-cols-2 gap-2">
      <PhotoFileInput ref={camera} label="Meal photo" capture="environment" onPick={onPick} />
      <PhotoFileInput ref={library} label="Meal photo from your photos" onPick={onPick} />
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
