'use client'

import type { Ref } from 'react'

type PhotoFileInputProps = {
  ref?: Ref<HTMLInputElement>
  /** What the input is for, read out by screen readers and used by tests. */
  label: string
  /**
   * `environment` opens the back camera straight away. Leave it out and the phone offers its
   * photo library (album) instead.
   */
  capture?: 'environment'
  onPick: (file: File | undefined) => void
  /** With it the input takes several photos at once and passes them all here, not to `onPick`. */
  onPickMany?: (files: File[]) => void
}

/**
 * A hidden photo input, opened by a button or a label around it. It is emptied after each pick,
 * so picking the same photo again still counts.
 */
export const PhotoFileInput = ({
  ref,
  label,
  capture,
  onPick,
  onPickMany,
}: PhotoFileInputProps) => (
  <input
    ref={ref}
    type="file"
    accept="image/*"
    multiple={onPickMany !== undefined}
    capture={capture}
    className="sr-only"
    tabIndex={-1}
    aria-label={label}
    onChange={(event) => {
      if (onPickMany) onPickMany([...(event.target.files ?? [])])
      else onPick(event.target.files?.[0])
      event.target.value = ''
    }}
  />
)
