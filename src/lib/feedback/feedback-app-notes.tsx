'use client'

import { BugIcon, LightbulbIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { filterNotes, screenLabel, type FeedbackKind } from './feedback-note.entity'
import { getFeedbackStore, useFeedback } from './use-feedback.hook'

/** How many of the app's open notes Settings lists; the rest are on the hub. */
export const APP_NOTES_SHOWN = 5

const KINDS: Record<FeedbackKind, { label: string; Icon: typeof BugIcon }> = {
  idea: { label: 'Idea', Icon: LightbulbIcon },
  bug: { label: 'Bug', Icon: BugIcon },
}

const shortDate = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })

type FeedbackAppNotesProps = { appSlug: string }

/** The open notes about one app, both of yours, newest first, for its Settings screen. */
export const FeedbackAppNotes = ({ appSlug }: FeedbackAppNotesProps) => {
  const { notes, hasFailed } = useFeedback()

  if (notes === null) {
    return hasFailed ? (
      <p role="alert" className="flex items-center gap-2 type-caption">
        Could not load the notes.
        <Button variant="ghost" onClick={() => void getFeedbackStore().reload()}>
          Try again
        </Button>
      </p>
    ) : (
      <p role="status" className="type-caption">
        Loading notes…
      </p>
    )
  }

  const open = filterNotes(notes, { status: 'open', appSlug })
  if (open.length === 0) return <p className="type-caption">No open notes about this app.</p>

  const hidden = open.length - APP_NOTES_SHOWN
  return (
    <>
      <ul aria-label="Open notes" className="flex flex-col gap-2">
        {open.slice(0, APP_NOTES_SHOWN).map((note) => {
          const { label, Icon } = KINDS[note.kind]
          const writer = note.authorName ? `${note.authorName} · ` : ''
          return (
            <li key={note.id} className="flex flex-col gap-1 rounded-md bg-secondary p-3">
              <p className="flex flex-wrap items-center gap-x-2 type-caption">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Icon aria-hidden className="size-3.5" />
                  {label}
                </span>
                <span>
                  {writer}
                  {screenLabel(note.appSlug, note.screen)}
                </span>
                <span className="ml-auto">{shortDate.format(note.createdAt)}</span>
              </p>
              <p className="line-clamp-3 whitespace-pre-wrap">{note.body}</p>
            </li>
          )
        })}
      </ul>
      {hidden > 0 && (
        <p className="type-caption">
          {hidden === 1 ? '1 more note' : `${hidden} more notes`} in Feedback on Our Hub.
        </p>
      )}
    </>
  )
}
