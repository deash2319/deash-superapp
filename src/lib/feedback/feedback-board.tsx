'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/lib/ui/states'
import { KIND_COPY } from './feedback-badges'
import { FeedbackChoice } from './feedback-choice'
import { OFFLINE_COPY } from './feedback-copy'
import { FeedbackNoteCard } from './feedback-note-card'
import {
  appsWithNotes,
  countByView,
  filterNotes,
  type FeedbackKind,
  type FeedbackView,
} from './feedback-note.entity'
import { FeedbackNoteSheet } from './feedback-note-sheet'
import { getFeedbackStore, useFeedback } from './use-feedback.hook'

type App = { slug: string; name: string }

export type FeedbackBoardProps = {
  /** Names for the apps the notes are about; not needed for one app's own notes. */
  apps?: readonly App[]
  /**
   * Shows one app's notes only, read from that app's own list, with no way to see the rest.
   * Left out, the board shows every app's notes and offers a filter by app.
   */
  appSlug?: string
  /** Shows this many notes at first, with a button for the rest. */
  limit?: number
  /**
   * Called when the kind or app filter changes, so a new note can start on what is being looked
   * at: the Bugs filter makes it a bug, an app picked on the hub makes it about that app.
   */
  onFilterChange?: (filter: FeedbackBoardFilter) => void
}

export type KindFilter = FeedbackKind | 'all'

/** What the board is filtered to; an empty `appSlug` means every app. */
export type FeedbackBoardFilter = { kind: KindFilter; appSlug: string }

/** The kind a new note starts as: a bug while looking at bugs, otherwise an idea. */
export const kindForNewNote = (kind: KindFilter): FeedbackKind => (kind === 'bug' ? 'bug' : 'idea')

const EMPTY_COPY: Record<FeedbackView, { title: string; message: string }> = {
  open: { title: 'Nothing open', message: 'Write a note when something could be better.' },
  backlog: {
    title: 'Nothing in the backlog',
    message: 'Park a note here when it can wait for a later round.',
  },
  closed: {
    title: 'Nothing closed yet',
    message: 'Notes you close show here, with what was done.',
  },
}

/**
 * Open, backlog and closed notes, filtered by kind (and by app on the hub). Tapping a note opens it in
 * full, to close it with a remark, open it again or delete it.
 */
export const FeedbackBoard = ({
  apps = [],
  appSlug,
  limit,
  onFilterChange,
}: FeedbackBoardProps) => {
  const { notes, hasFailed } = useFeedback(appSlug)
  const [view, setView] = useState<FeedbackView>('open')
  const [kind, setKind] = useState<KindFilter>('all')
  const [appFilter, setAppFilter] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const changeKind = (next: KindFilter) => {
    setKind(next)
    onFilterChange?.({ kind: next, appSlug: appFilter })
  }
  const changeApp = (next: string) => {
    setAppFilter(next)
    onFilterChange?.({ kind, appSlug: next })
  }

  const nameOf = (slug: string) => apps.find((app) => app.slug === slug)?.name ?? slug

  if (notes === null) {
    return hasFailed ? (
      <ErrorState message={OFFLINE_COPY} onRetry={() => void getFeedbackStore(appSlug).reload()} />
    ) : (
      <LoadingState />
    )
  }

  const counts = countByView(notes)
  const shown = filterNotes(notes, {
    view,
    appSlug: appSlug ?? (appFilter || undefined),
    kind: kind === 'all' ? undefined : kind,
  })
  const visible = limit && !showAll ? shown.slice(0, limit) : shown
  const hidden = shown.length - visible.length
  // Read from the list, so the sheet shows the note as it is now and shuts if it is gone.
  const opened = notes.find((note) => note.id === openId) ?? null

  return (
    <div className="flex flex-col gap-3">
      <FeedbackChoice
        name={`feedback-view-${appSlug ?? 'all'}`}
        label="Show"
        value={view}
        onChange={setView}
        options={[
          { value: 'open', label: `Open (${counts.open})` },
          { value: 'backlog', label: `Backlog (${counts.backlog})` },
          { value: 'closed', label: `Closed (${counts.closed})` },
        ]}
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="sm:flex-1">
          <FeedbackChoice
            name={`feedback-kind-${appSlug ?? 'all'}`}
            label="Kind"
            value={kind}
            onChange={changeKind}
            options={[
              { value: 'all', label: 'All' },
              { value: 'idea', label: KIND_COPY.idea.plural },
              { value: 'bug', label: KIND_COPY.bug.plural },
            ]}
          />
        </div>
        {!appSlug && (
          <label className="sm:flex-1">
            <span className="sr-only">Filter by app</span>
            <select
              value={appFilter}
              onChange={(change) => changeApp(change.target.value)}
              className="h-12 w-full rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">All apps</option>
              {appsWithNotes(notes).map((slug) => (
                <option key={slug} value={slug}>
                  {nameOf(slug)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState title={EMPTY_COPY[view].title} message={EMPTY_COPY[view].message} />
      ) : (
        <ul aria-label="Notes" className="flex flex-col gap-3">
          {visible.map((note) => (
            <FeedbackNoteCard
              key={note.id}
              note={note}
              appName={nameOf(note.appSlug)}
              showApp={!appSlug}
              onOpen={() => setOpenId(note.id)}
            />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <Button variant="ghost" onClick={() => setShowAll(true)}>
          Show all {shown.length}
        </Button>
      )}

      <FeedbackNoteSheet
        note={opened}
        appName={opened && !appSlug ? nameOf(opened.appSlug) : ''}
        storeAppSlug={appSlug}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}
