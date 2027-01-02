'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { Sheet } from '@/lib/ui/sheet'
import { FeedbackBoard } from './feedback-board'
import { FeedbackNoteForm } from './feedback-note-form'
import { closestScreen, lastScreen, type FeedbackScreen } from './feedback-screen'

/** How many of the app's notes Settings shows before "Show all". */
export const APP_NOTES_SHOWN = 5

type FeedbackEntryProps = {
  appSlug: string
  /** The app's main screens, so a note can say which one it is about. */
  screens: readonly FeedbackScreen[]
  /** Shown in a panel that is already titled Feedback, so without its own heading and frame. */
  isInPanel?: boolean
}

// Rendered only while the sheet is open, so the last screen is read in the browser, when needed.
const EntryForm = ({
  appSlug,
  screens,
  onSaved,
}: Pick<FeedbackEntryProps, 'appSlug' | 'screens'> & { onSaved: () => void }) => (
  <FeedbackNoteForm
    appSlug={appSlug}
    screens={screens}
    defaultScreen={closestScreen(screens, lastScreen(appSlug))}
    storeAppSlug={appSlug}
    onSaved={onSaved}
  />
)

/**
 * The Feedback section of a mini-app's Settings, or of a panel in an app without Settings: this
 * app's notes only, open and closed, both of yours, with a way to write one and to close one with
 * a remark. Other apps' notes are never read here; Our Hub's Feedback tab shows every app.
 * Needs `<FeedbackScreenTracker>` in the app's shell to know the screen a note is about.
 */
export const FeedbackEntry = ({ appSlug, screens, isInPanel = false }: FeedbackEntryProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const content = (
    <>
      <p className="type-caption">
        Note an idea or a bug about this app. Tap a note to close it with a remark on what was done.
      </p>
      <Sheet
        title="New note"
        open={isOpen}
        onOpenChange={setIsOpen}
        trigger={<Button variant="secondary">Write a note</Button>}
      >
        <EntryForm appSlug={appSlug} screens={screens} onSaved={() => setIsOpen(false)} />
      </Sheet>
      <FeedbackBoard appSlug={appSlug} limit={APP_NOTES_SHOWN} />
    </>
  )
  if (isInPanel) return <div className="flex flex-col gap-3">{content}</div>
  return (
    <GlassPanel
      as="section"
      isFramed
      aria-labelledby="feedback-heading"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id="feedback-heading" className="type-heading">
        Feedback
      </h2>
      {content}
    </GlassPanel>
  )
}
