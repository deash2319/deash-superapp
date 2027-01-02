'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { NOTE_ABOUT_LABELS, NOTE_ABOUTS, type NoteAbout } from '../../domain/nook.constants'
import type { Book } from '../../domain/nook-book.entity'
import { noteDraftSchema, type Note } from '../../domain/nook-note.entity'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookChoice } from './nook-choice.component'
import { NookField, NookText, wholeNumber } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'
import { NookAction } from './nook-header.component'
import { NookSwitch } from './nook-switch.component'

const ABOUT_OPTIONS = NOTE_ABOUTS.map((value) => ({ value, label: NOTE_ABOUT_LABELS[value] }))

type NookNoteSheetProps = {
  book: Book
  /** The note to change; null writes a new one, starting where the reader is. */
  note: Note | null
  partnerName: string | null
  isOpen: boolean
  onClose: () => void
}

const startOf = (book: Book, note: Note | null) => ({
  about: note?.about ?? ('line' as NoteAbout),
  chapter: String((note ? note.chapter : book.chapter) || ''),
  page: String((note ? note.page : book.page) || ''),
  quote: note?.quote ?? '',
  body: note?.body ?? '',
  isHidden: note?.isHidden ?? false,
})

const NoteForm = ({
  book,
  note,
  partnerName,
  onClose,
  onDirty,
}: Omit<NookNoteSheetProps, 'isOpen'> & { onDirty: () => void }) => {
  const { run } = useNookStore()
  const [draft, setDraft] = useState(() => startOf(book, note))
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const change = (changes: Partial<typeof draft>) => {
    onDirty()
    setError(null)
    setDraft({ ...draft, ...changes })
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const typed = {
      ...draft,
      chapter: wholeNumber(draft.chapter) || null,
      page: wholeNumber(draft.page) || null,
    }
    const parsed = noteDraftSchema.safeParse(typed)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the note.')
      return
    }
    setIsSaving(true)
    const saved = await run((app) =>
      app.saveNote({ id: note?.id ?? null, bookId: book.id, draft: typed }),
    )
    setIsSaving(false)
    if (saved) onClose()
  }

  const remove = async (id: string) => {
    onClose()
    const removed = await run((app) => app.remove('notes', id), {
      show: (data) => ({ ...data, notes: data.notes.filter((each) => each.id !== id) }),
    })
    if (removed) toastWithUndo('Note deleted', () => void run((app) => app.restore('notes', id)))
  }

  return (
    <form onSubmit={(event) => void save(event)} noValidate className="flex flex-col gap-5">
      <NookChoice
        label="About"
        options={ABOUT_OPTIONS}
        value={draft.about}
        onChange={(about) => change({ about })}
        className="justify-between"
      />
      {draft.about !== 'book' && (
        <div className="grid grid-cols-2 gap-6">
          <NookField
            label={draft.about === 'line' ? 'Chapter, if you know it' : 'Chapter'}
            inputMode="numeric"
            value={draft.chapter}
            onChange={(event) => change({ chapter: event.target.value })}
          />
          {draft.about === 'line' && (
            <NookField
              label="Page, if you know it"
              inputMode="numeric"
              value={draft.page}
              onChange={(event) => change({ page: event.target.value })}
            />
          )}
        </div>
      )}
      {draft.about === 'line' && (
        <NookText
          label="The line"
          maxLength={2000}
          fieldClassName="font-(family-name:--nook-serif) text-2xl leading-snug"
          value={draft.quote}
          onChange={(event) => change({ quote: event.target.value })}
        />
      )}
      <NookText
        label="What you thought"
        maxLength={4000}
        value={draft.body}
        onChange={(event) => change({ body: event.target.value })}
      />
      <NookSwitch
        label={`${partnerName ?? 'Your partner'} can see this`}
        isOn={!draft.isHidden}
        onChange={(isOn) => change({ isHidden: !isOn })}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isSaving}>
        Save note
      </Button>
      {note && (
        <NookAction className="self-center text-destructive" onClick={() => void remove(note.id)}>
          Delete note
        </NookAction>
      )}
    </form>
  )
}

/** Writes a note on the whole book, a chapter or one line, or changes one. */
export const NookNoteSheet = ({ isOpen, onClose, ...form }: NookNoteSheetProps) => {
  const [isDirty, setIsDirty] = useState(false)
  const close = () => {
    setIsDirty(false)
    onClose()
  }
  return (
    <NookFormSheet
      title={form.note ? 'Edit note' : 'Add a note'}
      isOpen={isOpen}
      onClose={close}
      isDirty={isDirty}
    >
      <NoteForm {...form} onClose={close} onDirty={() => setIsDirty(true)} />
    </NookFormSheet>
  )
}
