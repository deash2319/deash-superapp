'use client'

import { XIcon } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'

type WeddingSidePanelProps = {
  title: string
  /** Changes when the panel holds another row, so focus moves to the new heading (R9). */
  focusKey: string
  onClose: () => void
  /** The name with unsaved changes, while asking whether to drop them (R7); null otherwise. */
  askingAbout: string | null
  onKeepEditing: () => void
  onDiscard: () => void
  children: ReactNode
  className?: string
}

/**
 * The panel beside a desktop list (ADR-0021): a heading that takes focus when it opens, Close,
 * and the question asked when another row is picked over unsaved changes.
 */
export const WeddingSidePanel = ({
  title,
  focusKey,
  onClose,
  askingAbout,
  onKeepEditing,
  onDiscard,
  children,
  className,
}: WeddingSidePanelProps) => {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [focusKey])

  return (
    <Card
      isDense
      as="section"
      aria-labelledby={headingId}
      className={cn(
        'sticky top-6 flex max-h-[calc(100dvh-3rem)] flex-col gap-3 overflow-y-auto rounded-[18px] border border-input px-5 pt-4 pb-5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="wedding-display truncate text-[27px] leading-tight font-semibold outline-none"
        >
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-[10px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <XIcon aria-hidden className="size-4.5" />
        </button>
      </div>
      {askingAbout !== null && (
        <div
          role="alertdialog"
          aria-label="Unsaved changes"
          className="flex flex-col gap-3 rounded-xl border border-(--wedding-due) bg-background p-3"
        >
          <p className="text-sm">{`You have unsaved changes to ${askingAbout}.`}</p>
          <div className="flex gap-2">
            <Button type="button" className="h-10" onClick={onKeepEditing}>
              Keep editing
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </div>
      )}
      {children}
    </Card>
  )
}
