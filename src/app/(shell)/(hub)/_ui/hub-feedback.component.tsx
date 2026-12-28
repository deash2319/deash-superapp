'use client'

import { ClipboardListIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import {
  FeedbackBoard,
  kindForNewNote,
  type FeedbackBoardFilter,
} from '@/lib/feedback/feedback-board'
import { HUB_SLUG } from '@/lib/feedback/feedback-note.entity'
import { FeedbackNoteForm } from '@/lib/feedback/feedback-note-form'
import { FeedbackPromptPicker } from '@/lib/feedback/feedback-prompt-picker'
import { useFeedback } from '@/lib/feedback/use-feedback.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { LoadingState } from '@/lib/ui/states'

type App = { slug: string; name: string }
type HubFeedbackProps = { apps: readonly App[] }

/** Every idea and bug report from the apps, both of yours, to decide what to work on next. */
export const HubFeedback = ({ apps }: HubFeedbackProps) => {
  const [isAdding, setIsAdding] = useState(false)
  // What the board shows, so a new note starts on that app and kind; both can still be changed.
  const [filter, setFilter] = useState<FeedbackBoardFilter>({ kind: 'all', appSlug: '' })
  const { notes } = useFeedback()

  return (
    <div className="flex flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] pb-6 lg:max-w-3xl lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="hub-serif text-3xl font-semibold">Feedback</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ideas and bugs from every app. Tap one to close it with a remark.
          </p>
        </div>
        <Sheet
          title="New note"
          open={isAdding}
          onOpenChange={setIsAdding}
          trigger={
            <Button className="shrink-0">
              <PlusIcon aria-hidden />
              Add
            </Button>
          }
        >
          <FeedbackNoteForm
            appSlug={filter.appSlug || (apps[0]?.slug ?? HUB_SLUG)}
            defaultKind={kindForNewNote(filter.kind)}
            apps={apps}
            onSaved={() => setIsAdding(false)}
          />
        </Sheet>
      </header>
      <Sheet
        title="Generate prompt"
        description="Pick the open notes to work on, then copy a prompt to paste into your IDE."
        trigger={
          <Button variant="secondary" className="self-start">
            <ClipboardListIcon aria-hidden />
            Generate prompt
          </Button>
        }
      >
        {notes ? <FeedbackPromptPicker notes={notes} apps={apps} /> : <LoadingState />}
      </Sheet>
      <FeedbackBoard apps={apps} onFilterChange={setFilter} />
    </div>
  )
}
