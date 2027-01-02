'use client'

import { useId, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { EmptyState, ErrorState, LoadingState } from '@/lib/ui/states'
import { OFFLINE_COPY } from './feedback-copy'
import {
  countByView,
  filterNotes,
  groupNotesByApp,
  type FeedbackNote,
  type FeedbackView,
} from './feedback-note.entity'
import { FeedbackNoteRow } from './feedback-note-row'
import { FeedbackNoteSheet } from './feedback-note-sheet'
import { FeedbackTabs } from './feedback-tabs'
import { getFeedbackStore, useFeedback } from './use-feedback.hook'

type App = { slug: string; name: string }

export type FeedbackBoardProps = {
  /** Names for the apps the notes are about; not needed for one app's own notes. */
  apps?: readonly App[]
  /**
   * Shows one app's notes only, read from that app's own list, with no way to see the rest.
   * Left out, the board shows every app's notes, each under its app's name.
   */
  appSlug?: string
  /** Shows this many notes at first, with a button for the rest. */
  limit?: number
}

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

type RowsProps = { notes: readonly FeedbackNote[]; onOpen: (id: string) => void }

const Rows = ({ notes, onOpen, ...label }: RowsProps & { 'aria-label': string }) => (
  <ul {...label} className="flex flex-col divide-y">
    {notes.map((note) => (
      <FeedbackNoteRow key={note.id} note={note} onOpen={() => onOpen(note.id)} />
    ))}
  </ul>
)

/** One app's notes on the hub, under its name and how many there are. */
const AppGroup = ({ name, ...rows }: RowsProps & { name: string }) => {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1 pt-6 first:pt-5">
      <h2 id={headingId} className="font-semibold">
        {name}{' '}
        <span className="ml-1 text-sm font-normal text-muted-foreground">{rows.notes.length}</span>
      </h2>
      <Rows {...rows} aria-label={`${name} notes`} />
    </section>
  )
}

/**
 * Open, backlog and closed notes as plain rows: on the hub under their app's name, the app with
 * the newest note first; inside an app just its own. Tapping a note opens it in full, to close it
 * with a remark, open it again or delete it.
 */
export const FeedbackBoard = ({ apps = [], appSlug, limit }: FeedbackBoardProps) => {
  const { notes, hasFailed } = useFeedback(appSlug)
  const [view, setView] = useState<FeedbackView>('open')
  const [openId, setOpenId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const nameOf = (slug: string) => apps.find((app) => app.slug === slug)?.name ?? slug

  if (notes === null) {
    return hasFailed ? (
      <ErrorState message={OFFLINE_COPY} onRetry={() => void getFeedbackStore(appSlug).reload()} />
    ) : (
      <LoadingState />
    )
  }

  const listOf = (shownView: FeedbackView) => {
    const shown = filterNotes(notes, { view: shownView, appSlug })
    if (shown.length === 0) return <EmptyState {...EMPTY_COPY[shownView]} />
    const visible = limit && !showAll ? shown.slice(0, limit) : shown
    return (
      <>
        {appSlug ? (
          <Rows notes={visible} onOpen={setOpenId} aria-label="Notes" />
        ) : (
          groupNotesByApp(visible).map((group) => (
            <AppGroup
              key={group.appSlug}
              name={nameOf(group.appSlug)}
              notes={group.notes}
              onOpen={setOpenId}
            />
          ))
        )}
        {visible.length < shown.length && (
          <Button variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
            Show all {shown.length}
          </Button>
        )}
      </>
    )
  }

  // Read from the list, so the sheet shows the note as it is now and shuts if it is gone.
  const opened = notes.find((note) => note.id === openId) ?? null

  return (
    <GlassPanel>
      <FeedbackTabs value={view} counts={countByView(notes)} onChange={setView}>
        {listOf}
      </FeedbackTabs>
      <FeedbackNoteSheet
        note={opened}
        appName={opened && !appSlug ? nameOf(opened.appSlug) : ''}
        storeAppSlug={appSlug}
        onClose={() => setOpenId(null)}
      />
    </GlassPanel>
  )
}
