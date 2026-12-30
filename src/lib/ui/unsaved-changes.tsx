'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'

type UnsavedChangesProps = {
  /** What has unsaved changes, by the name people know it by. */
  about: string
  onKeepEditing: () => void
  onDiscard: () => void
  /** The app's border colour, and any spacing. */
  className?: string
  /** Moves the focus to Keep editing, and so into view, where the question can come up off screen. */
  takesFocus?: boolean
}

/** The question asked before something typed is dropped: keep editing, or let it go. */
export const UnsavedChanges = ({
  about,
  onKeepEditing,
  onDiscard,
  className,
  takesFocus = false,
}: UnsavedChangesProps) => {
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (takesFocus) keep.current?.focus()
  }, [takesFocus])

  return (
    <div
      role="alertdialog"
      aria-label="Unsaved changes"
      className={cn('flex flex-col gap-3 rounded-xl border bg-background p-3', className)}
    >
      <p className="text-sm">{`You have unsaved changes to ${about}.`}</p>
      <div className="flex gap-2">
        <Button ref={keep} type="button" className="h-10" onClick={onKeepEditing}>
          Keep editing
        </Button>
        <Button type="button" variant="ghost" className="h-10" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </div>
  )
}
