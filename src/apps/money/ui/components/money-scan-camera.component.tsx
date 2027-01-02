'use client'

import { ImageIcon, KeyboardIcon } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/lib/ui/button'
import { PhotoFileInput } from '@/lib/ui/photo-file-input'
import { cn } from '@/lib/utils'
import { useMoneyCamera } from '../hooks/use-money-camera.hook'

const CORNERS = [
  'top-5 left-5 rounded-tl-lg border-t-3 border-l-3',
  'top-5 right-5 rounded-tr-lg border-t-3 border-r-3',
  'bottom-5 left-5 rounded-bl-lg border-b-3 border-l-3',
  'right-5 bottom-5 rounded-br-lg border-r-3 border-b-3',
]

type MoneyScanCameraProps = {
  /** True while a photo is being read. */
  isReading: boolean
  onPhoto: (photo: File) => void
  onTypeItems: () => void
}

/**
 * The camera, ready for a receipt. Where the browser does not open it, the same button opens the
 * phone's own camera app. A photo can be picked instead, or the items typed.
 */
export const MoneyScanCamera = ({ isReading, onPhoto, onTypeItems }: MoneyScanCameraProps) => {
  const { video, state, takePhoto } = useMoneyCamera()
  const cameraApp = useRef<HTMLInputElement>(null)
  const album = useRef<HTMLInputElement>(null)
  const pick = (file: File | undefined) => file && onPhoto(file)

  const shoot = async () => {
    const photo = state === 'live' ? await takePhoto() : null
    if (photo) onPhoto(photo)
    else cameraApp.current?.click()
  }

  const words = isReading
    ? 'Reading the receipt…'
    : state === 'off'
      ? 'The camera can’t open in this page. Tap the button for your phone’s own camera.'
      : ''

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex h-[min(28rem,55dvh)] items-center justify-center overflow-hidden rounded-3xl bg-(--money-camera) text-(--money-camera-mark)">
        <video
          ref={video}
          muted
          playsInline
          aria-hidden
          className={cn('absolute inset-0 size-full object-cover', state !== 'live' && 'invisible')}
        />
        {CORNERS.map((corner) => (
          <span
            key={corner}
            aria-hidden
            className={cn('absolute size-8 border-(--money-camera-mark)', corner)}
          />
        ))}
        <p
          role="status"
          className={cn(
            'relative mb-16 max-w-64 text-center',
            words && 'rounded-lg bg-(--money-camera) p-3',
          )}
        >
          {words}
        </p>
        <button
          type="button"
          aria-label="Take a photo"
          disabled={isReading}
          onClick={shoot}
          className="absolute bottom-6 left-1/2 flex size-18 -translate-x-1/2 items-center justify-center rounded-full border-3 border-(--money-camera-mark) outline-none focus-visible:ring-3 focus-visible:ring-ring active:opacity-80 disabled:opacity-50"
        >
          <span aria-hidden className="size-14 rounded-full bg-(--money-camera-mark)" />
        </button>
      </div>
      <PhotoFileInput
        ref={cameraApp}
        label="Photo from the camera app"
        capture="environment"
        onPick={pick}
      />
      <PhotoFileInput ref={album} label="Receipt photo" onPick={pick} />
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          className="gap-1.5 px-2 text-sm"
          disabled={isReading}
          onClick={() => album.current?.click()}
        >
          <ImageIcon aria-hidden />
          Choose a photo
        </Button>
        <Button
          variant="secondary"
          className="gap-1.5 px-2 text-sm"
          disabled={isReading}
          onClick={onTypeItems}
        >
          <KeyboardIcon aria-hidden />
          Type items
        </Button>
      </div>
    </div>
  )
}
