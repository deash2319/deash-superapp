'use client'

import { MessageSquareTextIcon } from 'lucide-react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { Button } from '@/lib/ui/button'
import { Sheet, SheetsOnTheRight } from '@/lib/ui/sheet'

/** One of Health's pages, as its manifest lists them. */
export type HealthPage = { href: string; label: string }

/** Health has no Settings, so its Feedback opens from a button, in a panel on the right. */
export const HealthFeedback = ({ pages }: { pages: readonly HealthPage[] }) => (
  <SheetsOnTheRight>
    <Sheet
      title="Feedback"
      trigger={
        <Button variant="ghost" size="icon" title="Feedback" className="glass-fill">
          <MessageSquareTextIcon aria-hidden />
          <span className="sr-only">Feedback</span>
        </Button>
      }
    >
      <FeedbackEntry
        appSlug="health"
        screens={pages.map(({ href, label }) => ({ path: href, label }))}
        isInPanel
      />
    </Sheet>
  </SheetsOnTheRight>
)
