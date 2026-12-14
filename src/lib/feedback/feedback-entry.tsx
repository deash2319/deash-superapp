'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { FeedbackAppNotes } from './feedback-app-notes'
import { FeedbackNoteForm } from './feedback-note-form'
import { closestScreen, lastScreen, type FeedbackScreen } from './feedback-screen'

type FeedbackEntryProps = {
  appSlug: string
  /** The app's main screens, so a note can say which one it is about. */
  screens: readonly FeedbackScreen[]
}

// Rendered only while the sheet is open, so the last screen is read in the browser, when needed.
const EntryForm = ({ appSlug, screens, onSaved }: FeedbackEntryProps & { onSaved: () => void }) => (
  <FeedbackNoteForm
    appSlug={appSlug}
    screens={screens}
    defaultScreen={closestScreen(screens, lastScreen(appSlug))}
    onSaved={onSaved}
  />
)

/**
 * The Feedback section of a mini-app's Settings: the app's open notes, both of yours, and a
 * way to write one. Notes go to the Feedback tab on Our Hub, filed against the screen the
 * person was on before opening Settings.
 * Needs `<FeedbackScreenTracker>` in the app's shell to know that screen.
 */
export const FeedbackEntry = ({ appSlug, screens }: FeedbackEntryProps) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <section
      aria-labelledby="feedback-heading"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="feedback-heading" className="type-heading">
        Feedback
      </h2>
      <p className="type-caption">
        Note an idea or a bug. Every note shows in Feedback on Our Hub, so you can see what to work
        on next.
      </p>
      <FeedbackAppNotes appSlug={appSlug} />
      <Sheet
        title="New note"
        open={isOpen}
        onOpenChange={setIsOpen}
        trigger={<Button variant="secondary">Write a note</Button>}
      >
        <EntryForm appSlug={appSlug} screens={screens} onSaved={() => setIsOpen(false)} />
      </Sheet>
      <Button asChild variant="ghost">
        <Link href="/feedback">See all feedback</Link>
      </Button>
    </section>
  )
}
