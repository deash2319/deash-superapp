'use client'

import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { FeedbackBoard } from '@/lib/feedback/feedback-board'
import { HUB_SLUG } from '@/lib/feedback/feedback-note.entity'
import { FeedbackNoteForm } from '@/lib/feedback/feedback-note-form'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'

type App = { slug: string; name: string }
type HubFeedbackProps = { apps: readonly App[] }

/** Every idea and bug report from the apps, both of yours, to decide what to work on next. */
export const HubFeedback = ({ apps }: HubFeedbackProps) => {
  const [isAdding, setIsAdding] = useState(false)

  return (
    <div className="flex flex-col gap-4 px-5 pt-8 pb-6 lg:max-w-3xl lg:px-14 lg:pt-12">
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
            appSlug={apps[0]?.slug ?? HUB_SLUG}
            apps={apps}
            onSaved={() => setIsAdding(false)}
          />
        </Sheet>
      </header>
      <FeedbackBoard apps={apps} />
    </div>
  )
}
