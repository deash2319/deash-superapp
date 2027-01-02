'use client'

import { BarcodeIcon, LockIcon, TextAlignStartIcon } from 'lucide-react'
import { useState } from 'react'
import type { Book } from '../../domain/nook-book.entity'
import { noteWhere, type Note } from '../../domain/nook-note.entity'
import { useNookView } from '../hooks/use-nook-view.hook'
import { NookAction, NookHeading } from './nook-header.component'
import { NookNoteSheet } from './nook-note-sheet.component'
import { NookPageEdge } from './nook-page-edge.component'
import { NookViewToggle } from './nook-view-toggle.component'

const NOTE_VIEWS = [
  { label: 'Notes in a list', Icon: TextAlignStartIcon },
  { label: 'Notes along the page edge', Icon: BarcodeIcon },
] as const

/** What a note says: the line from the book first, then what its reader thought. */
const Words = ({ note }: { note: Note }) => (
  <>
    {note.quote && (
      <span className="block font-(family-name:--nook-serif) text-xl leading-snug wrap-anywhere">
        {`“${note.quote}”`}
      </span>
    )}
    {note.body && <span className="block whitespace-pre-line wrap-anywhere">{note.body}</span>}
  </>
)

const Private = () => (
  <span className="inline-flex items-center gap-1">
    <LockIcon aria-hidden className="size-3.5" />
    Only you can see this
  </span>
)

type NookNotesProps = {
  book: Book
  notes: readonly Note[]
  isYours: boolean
  partnerName: string | null
}

/**
 * A book's notes, in the order of the book, or beside a picture of its pages from the side. Yours
 * open to be changed; the other person's are only read.
 */
export const NookNotes = ({ book, notes, isYours, partnerName }: NookNotesProps) => {
  const [byEdge, setByEdge] = useNookView('notes')
  const [open, setOpen] = useState<Note | 'new' | null>(null)
  const { pages } = book
  // Without a page count there is no edge to draw.
  const isEdge = byEdge && pages !== null
  return (
    <section aria-label="Notes" className="flex flex-col gap-3">
      <NookHeading
        end={
          <span className="flex items-center gap-4 text-base">
            {pages !== null && notes.length > 0 && (
              <NookViewToggle
                label="Show notes as"
                views={NOTE_VIEWS}
                isSecond={byEdge}
                onChange={setByEdge}
              />
            )}
            {isYours && <NookAction onClick={() => setOpen('new')}>Add note</NookAction>}
          </span>
        }
      >
        {isYours ? 'Notes' : `${partnerName ?? 'Partner'}’s notes`}
      </NookHeading>
      {isEdge && notes.length > 0 && (
        <NookPageEdge book={{ page: book.page, pages }} notes={notes} />
      )}
      {notes.length === 0 && (
        <p className="text-muted-foreground">
          {isYours
            ? 'Keep a line you liked, or what you thought of a chapter.'
            : 'None to see yet.'}
        </p>
      )}
      <ul className="flex flex-col">
        {notes.map((note) => {
          const row = isEdge ? (
            <span className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2">
              <span className="font-(family-name:--nook-serif) text-xl leading-snug font-medium text-primary tabular-nums">
                {note.page ?? ''}
              </span>
              <span>
                <Words note={note} />
                {(note.page === null || note.isHidden) && (
                  <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                    {note.page === null && noteWhere(note)}
                    {note.isHidden && <Private />}
                  </span>
                )}
              </span>
            </span>
          ) : (
            <>
              <Words note={note} />
              <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                {noteWhere(note)}
                {note.isHidden && <Private />}
              </span>
            </>
          )
          return (
            <li key={note.id}>
              {isYours ? (
                <button
                  type="button"
                  onClick={() => setOpen(note)}
                  className="block w-full rounded-sm py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
                >
                  {row}
                </button>
              ) : (
                <div className="py-3">{row}</div>
              )}
            </li>
          )
        })}
      </ul>
      {open !== null && (
        <NookNoteSheet
          book={book}
          note={open === 'new' ? null : open}
          partnerName={partnerName}
          isOpen
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  )
}
