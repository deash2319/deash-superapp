'use client'

import { XIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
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

const SheetPlacement = createContext<'bottom' | 'right'>('bottom')

/**
 * Opens every sheet inside as a panel down the right side, for a laptop page that borrows a
 * phone form (ADR-0028). The sheet itself needs no change.
 */
export const SheetsOnTheRight = ({ children }: { children: ReactNode }) => (
  <SheetPlacement value="right">{children}</SheetPlacement>
)

const PLACES = {
  bottom:
    'right-0 left-(--sidebar-room,0px) mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-xl border-t data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
  right:
    'top-0 right-0 w-[27rem] max-w-full border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
}

/** Panel that slides up from the bottom, within reach of a thumb. */
export const Sheet = ({ trigger, title, description, children, ...state }: SheetProps) => {
  const themeRoot = useThemeRoot()
  const place = useContext(SheetPlacement)
  return (
    <Dialog.Root {...state}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal container={themeRoot}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          // Radix warns unless a missing description is stated.
          {...(description ? {} : { 'aria-describedby': undefined })}
          onInteractOutside={keepOpenForToast}
          data-placement={place}
          className={cn(
            'fixed bottom-0 z-50 flex flex-col gap-4 overflow-y-auto bg-popover p-4 has-[[data-over-page]]:scroll-pb-[calc(6rem+env(safe-area-inset-bottom))] pb-[calc(1rem+env(safe-area-inset-bottom))] text-popover-foreground data-[state=closed]:animate-out data-[state=open]:animate-in',
            PLACES[place],
          )}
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
