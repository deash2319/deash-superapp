'use client'

import { XIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { useThemeRoot } from './app-theme'
import { Button } from './button'

type SheetProps = {
  trigger?: ReactNode
  title: string
  description?: string
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/** A toast sits over the sheet, so pressing its Undo is not a tap outside. */
const keepOpenForToast = (event: Event) => {
  if (event.target instanceof Element && event.target.closest('[data-sonner-toaster]')) {
    event.preventDefault()
  }
}

/** Panel that slides up from the bottom, within reach of a thumb. */
export const Sheet = ({ trigger, title, description, children, ...state }: SheetProps) => {
  const themeRoot = useThemeRoot()
  return (
    <Dialog.Root {...state}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal container={themeRoot}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          // Radix warns unless a missing description is stated.
          {...(description ? {} : { 'aria-describedby': undefined })}
          onInteractOutside={keepOpenForToast}
          className="fixed right-0 left-(--sidebar-room,0px) bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-xl border-t bg-popover p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-popover-foreground data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom"
        >
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="type-heading">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <XIcon />
              </Button>
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description className="type-caption">{description}</Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
