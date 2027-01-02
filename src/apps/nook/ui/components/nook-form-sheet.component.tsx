'use client'

import { useState, type ReactNode } from 'react'
import { Sheet } from '@/lib/ui/sheet'
import { UnsavedChanges } from '@/lib/ui/unsaved-changes'
import { lookStyle, useNookLook } from './nook-look.component'

type NookFormSheetProps = {
  title: string
  isOpen: boolean
  onClose: () => void
  /** Something typed would be lost: ask before closing. */
  isDirty?: boolean
  children: ReactNode
}

/** A sheet in the colours of the book around it, which does not drop what was typed by accident. */
export const NookFormSheet = ({
  title,
  isOpen,
  onClose,
  isDirty = false,
  children,
}: NookFormSheetProps) => {
  const look = useNookLook()
  const [isAsking, setIsAsking] = useState(false)
  const close = () => {
    setIsAsking(false)
    onClose()
  }
  return (
    <Sheet
      title={title}
      open={isOpen}
      onOpenChange={(open) => {
        if (open) return
        if (isDirty) setIsAsking(true)
        else close()
      }}
    >
      <div style={lookStyle(look)} className="flex flex-col gap-5">
        {isAsking && (
          <UnsavedChanges
            about={title.toLowerCase()}
            takesFocus
            onKeepEditing={() => setIsAsking(false)}
            onDiscard={close}
          />
        )}
        {children}
      </div>
    </Sheet>
  )
}
