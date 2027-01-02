'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Select } from '@/lib/ui/select'
import { FORMAT_LABELS, FORMATS, GENRES } from '../../domain/nook.constants'
import { bookDraftSchema, type Book } from '../../domain/nook-book.entity'
import { useNookToday } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookChoice } from './nook-choice.component'
import { NookField, wholeNumber } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'

const FORMAT_OPTIONS = FORMATS.map((value) => ({ value, label: FORMAT_LABELS[value] }))

type BookFormProps = { book: Book; onClose: () => void; onDirty: () => void }

const BookForm = ({ book, onClose, onDirty }: BookFormProps) => {
  const { run } = useNookStore()
  const today = useNookToday()
  const [draft, setDraft] = useState({
    title: book.title,
    author: book.author ?? '',
    pages: String(book.pages ?? ''),
    genre: book.genre ?? '',
    format: book.format,
    tags: book.tags.join(', '),
  })
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const change = (changes: Partial<typeof draft>) => {
    onDirty()
    setError(null)
    setDraft({ ...draft, ...changes })
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const pages = wholeNumber(draft.pages)
    const typed = {
      ...draft,
      pages: pages === 0 ? null : pages,
      tags: draft.tags.split(',').filter((tag) => tag.trim() !== ''),
    }
    if (draft.pages.trim() !== '' && pages === null) {
      setError('Pages should be a whole number.')
      return
    }
    if (!bookDraftSchema.safeParse(typed).success) {
      setError(typed.title.trim() === '' ? 'A book needs a title.' : 'Something is too long.')
      return
    }
    setIsSaving(true)
    const saved = await run((app) => app.saveBook({ id: book.id, draft: typed, today }))
    setIsSaving(false)
    if (saved) onClose()
  }

  // A genre typed by an older catalogue stays on offer, so saving does not lose it.
  const genres = [...new Set([...GENRES, ...(book.genre ? [book.genre] : [])])]

  return (
    <form onSubmit={(event) => void save(event)} noValidate className="flex flex-col gap-5">
      <NookField
        label="Title"
        maxLength={200}
        value={draft.title}
        onChange={(event) => change({ title: event.target.value })}
      />
      <NookField
        label="Author"
        maxLength={200}
        value={draft.author}
        onChange={(event) => change({ author: event.target.value })}
      />
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-end gap-6">
        <NookField
          label="Pages"
          inputMode="numeric"
          value={draft.pages}
          onChange={(event) => change({ pages: event.target.value })}
        />
        <label className="flex flex-col gap-1 text-sm text-muted-foreground">
          Genre
          <Select value={draft.genre} onChange={(event) => change({ genre: event.target.value })}>
            <option value="">Not set</option>
            {genres.map((genre) => (
              <option key={genre}>{genre}</option>
            ))}
          </Select>
        </label>
      </div>
      <NookField
        label="Tags, with commas between"
        placeholder="cosy, sad ending"
        autoCapitalize="none"
        value={draft.tags}
        onChange={(event) => change({ tags: event.target.value })}
      />
      <NookChoice
        label="Format"
        options={FORMAT_OPTIONS}
        value={draft.format}
        onChange={(format) => change({ format })}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isSaving}>
        Save details
      </Button>
    </form>
  )
}

type NookBookSheetProps = { book: Book; isOpen: boolean; onClose: () => void }

/** Corrects a book: its title, length, genre, tags and whether it is on the Kobo. */
export const NookBookSheet = ({ book, isOpen, onClose }: NookBookSheetProps) => {
  const [isDirty, setIsDirty] = useState(false)
  const close = () => {
    setIsDirty(false)
    onClose()
  }
  return (
    <NookFormSheet title="Edit details" isOpen={isOpen} onClose={close} isDirty={isDirty}>
      <BookForm book={book} onClose={close} onDirty={() => setIsDirty(true)} />
    </NookFormSheet>
  )
}
