'use client'

import { ClipboardListIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { FeedbackBoard } from '@/lib/feedback/feedback-board'
import { HUB_SLUG } from '@/lib/feedback/feedback-note.entity'
import { FeedbackNoteForm } from '@/lib/feedback/feedback-note-form'
import { FeedbackPromptPicker } from '@/lib/feedback/feedback-prompt-picker'
import { lastApp } from '@/lib/feedback/feedback-screen'
import { useFeedback } from '@/lib/feedback/use-feedback.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { LoadingState } from '@/lib/ui/states'

type App = { slug: string; name: string }
type HubFeedbackProps = { apps: readonly App[] }

// Rendered only while the sheet is open, so the last app is read in the browser, when needed.
const NewNote = ({ apps, onSaved }: HubFeedbackProps & { onSaved: () => void }) => {
  const last = lastApp()
  const appSlug = apps.find((app) => app.slug === last)?.slug ?? HUB_SLUG
  return <FeedbackNoteForm appSlug={appSlug} apps={apps} onSaved={onSaved} />
}

/** Every idea and bug report from the apps, both of yours, to decide what to work on next. */
export const HubFeedback = ({ apps }: HubFeedbackProps) => {
  const [isAdding, setIsAdding] = useState(false)
  const { notes } = useFeedback()

  return (
    <div className="flex flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] pb-6 lg:max-w-3xl lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
      <header className="flex items-center gap-2">
        <h1 className="mr-auto hub-serif text-3xl font-semibold">Feedback</h1>
        <Sheet
          title="Generate prompt"
          description="Pick the open notes to work on, then copy a prompt to paste into your IDE."
          trigger={
            // An icon on a phone, with its words on a laptop; screen readers always get the words.
            <Button
              variant="ghost"
              size="icon"
              className="glass-fill lg:w-auto lg:bg-secondary lg:px-4"
            >
              <ClipboardListIcon aria-hidden />
              <span className="sr-only lg:not-sr-only">Generate prompt</span>
            </Button>
          }
        >
          {notes ? <FeedbackPromptPicker notes={notes} apps={apps} /> : <LoadingState />}
        </Sheet>
        <Sheet
          title="New note"
          open={isAdding}
          onOpenChange={setIsAdding}
          trigger={
            <Button>
              <PlusIcon aria-hidden />
              Add
            </Button>
          }
        >
          <NewNote apps={apps} onSaved={() => setIsAdding(false)} />
        </Sheet>
      </header>
      <FeedbackBoard apps={apps} />
    </div>
  )
}
