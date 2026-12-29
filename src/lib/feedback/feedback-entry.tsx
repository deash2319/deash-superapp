'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { Sheet } from '@/lib/ui/sheet'
import { FeedbackBoard, kindForNewNote, type KindFilter } from './feedback-board'
import type { FeedbackKind } from './feedback-note.entity'
import { FeedbackNoteForm } from './feedback-note-form'
import { closestScreen, lastScreen, type FeedbackScreen } from './feedback-screen'

/** How many of the app's notes Settings shows before "Show all". */
export const APP_NOTES_SHOWN = 5

type FeedbackEntryProps = {
  appSlug: string
  /** The app's main screens, so a note can say which one it is about. */
  screens: readonly FeedbackScreen[]
}

// Rendered only while the sheet is open, so the last screen is read in the browser, when needed.
const EntryForm = ({
  appSlug,
  screens,
  defaultKind,
  onSaved,
}: FeedbackEntryProps & { defaultKind: FeedbackKind; onSaved: () => void }) => (
  <FeedbackNoteForm
    appSlug={appSlug}
    defaultKind={defaultKind}
    screens={screens}
    defaultScreen={closestScreen(screens, lastScreen(appSlug))}
    storeAppSlug={appSlug}
    onSaved={onSaved}
  />
)

/**
 * The Feedback section of a mini-app's Settings: this app's notes only, open and closed, both of
 * yours, with a way to write one and to close one with a remark. Other apps' notes are never read
 * here; Our Hub's Feedback tab shows every app.
 * Needs `<FeedbackScreenTracker>` in the app's shell to know the screen a note is about.
 */
export const FeedbackEntry = ({ appSlug, screens }: FeedbackEntryProps) => {
  const [isOpen, setIsOpen] = useState(false)
  // The board's kind filter, so a note written while looking at bugs starts as a bug.
  const [kind, setKind] = useState<KindFilter>('all')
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
      <p className="type-caption">
        Note an idea or a bug about this app. Tap a note to close it with a remark on what was done.
      </p>
      <Sheet
        title="New note"
        open={isOpen}
        onOpenChange={setIsOpen}
        trigger={<Button variant="secondary">Write a note</Button>}
      >
        <EntryForm
          appSlug={appSlug}
          screens={screens}
          defaultKind={kindForNewNote(kind)}
          onSaved={() => setIsOpen(false)}
        />
      </Sheet>
      <FeedbackBoard
        appSlug={appSlug}
        limit={APP_NOTES_SHOWN}
        onFilterChange={(filter) => setKind(filter.kind)}
      />
    </GlassPanel>
  )
}
