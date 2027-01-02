import { useEffect, useRef, useState } from 'react'

/** Big enough to read small print; a phone gives the nearest it has. */
const IDEAL_SIDE = 1920

/**
 * The phone's back camera, live in the page for as long as it is on the screen. It is `off` when
 * the browser has none or the person said no; then the phone's own camera app takes the photo.
 */
export const useMoneyCamera = () => {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'live' | 'off'>('starting')

  useEffect(() => {
    let stream: MediaStream | null = null
    // Counts up each time it opens or closes, so an answer that comes too late is let go.
    let turn = 0
    const release = (opened: MediaStream | null) =>
      opened?.getTracks().forEach((track) => track.stop())
    const close = () => {
      turn += 1
      release(stream)
      stream = null
    }
    const open = async () => {
      const mine = (turn += 1)
      setState('starting')
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: IDEAL_SIDE },
            height: { ideal: IDEAL_SIDE },
          },
        })
        if (mine !== turn || !video.current) return release(opened)
        stream = opened
        video.current.srcObject = opened
        await video.current.play()
        if (mine === turn) setState('live')
      } catch {
        // No camera, no permission, or a page that may not ask: nothing is wrong, it is just off.
        if (mine === turn) {
          close()
          setState('off')
        }
      }
    }
    // A phone freezes the picture of a page that is not on screen, so it starts again after.
    const onVisibility = () => (document.hidden ? close() : void open())
    document.addEventListener('visibilitychange', onVisibility)
    void open()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      close()
    }
  }, [])

  /** What the camera sees now, as a photo. Null when it can't be made. */
  const takePhoto = async (): Promise<File | null> => {
    const { current } = video
    if (!current?.videoWidth) return null
    const canvas = document.createElement('canvas')
    canvas.width = current.videoWidth
    canvas.height = current.videoHeight
    canvas.getContext('2d')?.drawImage(current, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    )
    return blob && new File([blob], 'receipt.jpg', { type: 'image/jpeg' })
  }

  return { video, state, takePhoto }
}
