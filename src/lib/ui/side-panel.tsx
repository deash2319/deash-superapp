'use client'

import { XIcon } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card } from './card'
import { UnsavedChanges } from './unsaved-changes'

type SidePanelProps = {
  title: string
  /** Changes when the panel holds another row, so focus moves to the new heading. */
  focusKey: string
  /** False when something inside takes the focus instead of the heading. */
  takesFocus?: boolean
  onClose: () => void
  /** The name with unsaved changes, while asking whether to drop them; null otherwise. */
  askingAbout: string | null
  onKeepEditing: () => void
  onDiscard: () => void
  /** Also closes on Escape, wherever the focus is. Only for an `onClose` that asks before it drops anything. */
  closesOnEscape?: boolean
  children: ReactNode
  className?: string
  /** The app's own type for the heading. */
  titleClassName?: string
  /** The app's border colour for the question. */
  questionClassName?: string
}

/**
 * The panel beside a desktop list (ADR-0021): a heading that takes focus when it opens, Close,
 * and the question asked when another row is picked over unsaved changes.
 */
export const SidePanel = ({
  title,
  focusKey,
  takesFocus = true,
  onClose,
  askingAbout,
  onKeepEditing,
  onDiscard,
  closesOnEscape = false,
  children,
  className,
  titleClassName = 'type-heading',
  questionClassName,
}: SidePanelProps) => {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takesFocus) heading.current?.focus()
  }, [takesFocus, focusKey])

  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    // A sheet over the panel takes the key for itself.
    if (document.querySelector('[role="dialog"]')) return
    onClose()
  })
  useEffect(() => {
    if (!closesOnEscape) return
    const listen = (event: KeyboardEvent) => closeOnEscape(event)
    document.addEventListener('keydown', listen)
    return () => document.removeEventListener('keydown', listen)
  }, [closesOnEscape])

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
          className={cn('truncate outline-none', titleClassName)}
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
        <UnsavedChanges
          about={askingAbout}
          onKeepEditing={onKeepEditing}
          onDiscard={onDiscard}
          className={questionClassName}
        />
      )}
      {children}
    </Card>
  )
}
