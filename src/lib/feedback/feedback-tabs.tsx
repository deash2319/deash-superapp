'use client'

import { Tabs } from 'radix-ui'
import type { ReactNode } from 'react'
import { FEEDBACK_VIEWS, type FeedbackView } from './feedback-note.entity'

const VIEW_LABEL: Record<FeedbackView, string> = {
  open: 'Open',
  backlog: 'Backlog',
  closed: 'Closed',
}

const isView = (value: string): value is FeedbackView =>
  (FEEDBACK_VIEWS as readonly string[]).includes(value)

export type FeedbackTabsProps = {
  value: FeedbackView
  counts: Record<FeedbackView, number>
  onChange: (view: FeedbackView) => void
  /** Draws the notes of a tab; called for the open one. */
  children: (view: FeedbackView) => ReactNode
}

/** Open, Backlog and Closed, the picked one underlined. An empty tab shows no count. */
export const FeedbackTabs = ({ value, counts, onChange, children }: FeedbackTabsProps) => (
  <Tabs.Root value={value} onValueChange={(next) => isView(next) && onChange(next)}>
    <Tabs.List aria-label="Show" className="flex gap-6 border-b">
      {FEEDBACK_VIEWS.map((view) => (
        <Tabs.Trigger
          key={view}
          value={view}
          className="-mb-px flex min-h-11 min-w-11 items-center gap-1.5 border-b-2 border-transparent font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=active]:border-primary data-[state=active]:text-foreground"
        >
          {VIEW_LABEL[view]}
          {counts[view] > 0 && (
            <>
              {' '}
              <span className="text-sm font-normal text-muted-foreground">{counts[view]}</span>
            </>
          )}
        </Tabs.Trigger>
      ))}
    </Tabs.List>
    {FEEDBACK_VIEWS.map((view) => (
      <Tabs.Content
        key={view}
        value={view}
        className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {view === value && children(view)}
      </Tabs.Content>
    ))}
  </Tabs.Root>
)
