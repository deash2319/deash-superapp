'use client'

import { SearchIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import {
  FORMAT_LABELS,
  FORMATS,
  SHELF_LABELS,
  type Format,
  type Shelf,
} from '../../domain/nook.constants'
import { isSameBook, NO_COVER } from '../../domain/nook-book.entity'
import type { FoundBook, FoundCover } from '../../domain/nook-lookup.entity'
import { NookChoice } from '../components/nook-choice.component'
import { NookCover } from '../components/nook-cover.component'
import { NookCoverPicker } from '../components/nook-cover-picker.component'
import { NookField, wholeNumber } from '../components/nook-field.component'
import { NookAction, NookHeader } from '../components/nook-header.component'
import { NookLook } from '../components/nook-look.component'
import { NookPage } from '../components/nook-page.component'
import type { ChosenCover } from '../hooks/use-nook-cover-reader.hook'
import { useNookLateCover } from '../hooks/use-nook-late-cover.hook'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { useNookSearch } from '../hooks/use-nook-search.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'

const TO_LIBRARY = { href: '/nook', label: 'Back to Library' }

type FindProps = { onPick: (book: FoundBook) => void; onType: (title: string) => void }

/** Step one: find the book. */
const Find = ({ onPick, onType }: FindProps) => {
  const [typed, setTyped] = useState('')
  const { books: owned } = useNookLibrary()
  const { books, isSearching, error, isEmpty } = useNookSearch(typed)
  return (
    <NookPage className="gap-4">
      <NookHeader title="Add a book" back={TO_LIBRARY} />
      <label className="flex items-center gap-3 border-b-2 border-foreground">
        <SearchIcon aria-hidden className="size-5 shrink-0" />
        <input
          type="search"
          enterKeyHint="search"
          autoFocus
          aria-label="Title or author"
          placeholder="Title or author"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="h-12 w-full bg-transparent text-lg outline-none placeholder:text-muted-foreground"
        />
      </label>
      <div role="status" className="text-sm text-muted-foreground">
        {isSearching && 'Searching…'}
        {isEmpty && 'Nothing found under that name.'}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-5">
        {books.map((book) => {
          const mine = owned.find((each) => isSameBook(each, book))
          const row = (
            <>
              <NookCover
                book={{ ...book, cover: NO_COVER, coverSrc: book.thumbnail }}
                className="w-17"
              />
              <span className="min-w-0 self-center">
                <span className="block font-(family-name:--nook-serif) text-xl leading-tight font-medium">
                  {book.title}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{book.author}</span>
                <span className="block text-sm text-muted-foreground">
                  {[book.genre, book.year].filter(Boolean).join(', ')}
                </span>
                {mine && (
                  <span className="block text-sm font-semibold text-primary">
                    {`In your library, ${SHELF_LABELS[mine.shelf].toLowerCase()}`}
                  </span>
                )}
              </span>
            </>
          )
          const rowClass =
            'flex w-full gap-4 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70'
          return (
            <li key={`${book.key}-${book.title}-${book.author}`}>
              {mine ? (
                <Link href={`/nook/books/${mine.id}`} className={rowClass}>
                  {row}
                </Link>
              ) : (
                <button type="button" onClick={() => onPick(book)} className={rowClass}>
                  {row}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="flex items-center justify-center gap-2 text-muted-foreground">
        Can’t find it?
        <NookAction onClick={() => onType(typed.trim())}>Type it in</NookAction>
      </p>
    </NookPage>
  )
}

/** The book typed by hand, when no catalogue has it. */
const TypeIn = ({
  title: start,
  onBack,
  onPick,
}: {
  title: string
  onBack: () => void
  onPick: (book: FoundBook) => void
}) => {
  const [title, setTitle] = useState(start)
  const [author, setAuthor] = useState('')
  const next = (event: FormEvent) => {
    event.preventDefault()
    onPick({
      key: null,
      title: title.trim(),
      author: author.trim() || null,
      pages: null,
      genre: null,
      year: null,
      thumbnail: null,
    })
  }
  return (
    <NookPage>
      <form onSubmit={next} className="flex flex-col gap-6">
        <NookHeader title="Type it in" back={{ onBack, label: 'Back to search' }} />
        <NookField
          label="Title"
          autoFocus
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <NookField
          label="Author"
          maxLength={200}
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
        />
        <Button type="submit" size="block" disabled={title.trim() === ''}>
          Choose a cover
        </Button>
      </form>
    </NookPage>
  )
}

/** New books start on one of these; one that was finished is asked when, and how it was. */
const SHELF_OPTIONS = (['want', 'reading', 'finished'] as const).map((value) => ({
  value,
  label: SHELF_LABELS[value],
}))
const FORMAT_OPTIONS = FORMATS.map((value) => ({ value, label: FORMAT_LABELS[value] }))

/** Step two: its cover, its shelf, and whether it is on the Kobo. */
const PickCover = ({ book, onBack }: { book: FoundBook; onBack: () => void }) => {
  const router = useRouter()
  const { run } = useNookStore()
  const { today, books: owned } = useNookLibrary()
  const [cover, setCover] = useState<ChosenCover | null>(null)
  const [pages, setPages] = useState(book.pages === null ? '' : String(book.pages))
  const [shelf, setShelf] = useState<Extract<Shelf, 'want' | 'reading' | 'finished'>>('want')
  // Whatever the last book added was on is the best guess for this one.
  const [format, setFormat] = useState<Format>(
    () => [...owned].sort((a, b) => b.addedAt.localeCompare(a.addedAt))[0]?.format ?? 'paper',
  )
  const [isSaving, setIsSaving] = useState(false)
  const [isWaiting, setIsWaiting] = useState(true)

  const addCoverLater = useNookLateCover()
  const picked = useRef<FoundCover | null>(null)

  const takePages = useCallback((edition: FoundCover) => {
    picked.current = edition
    if (edition.pages !== null) setPages(String(edition.pages))
  }, [])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const saved = await run(
      (app) =>
        app.saveBook({
          id: null,
          draft: {
            title: book.title.slice(0, 200),
            author: book.author?.slice(0, 200) ?? null,
            pages: wholeNumber(pages) || null,
            genre: book.genre,
            format,
            tags: [],
          },
          cover: isWaiting ? undefined : cover?.input,
          shelf: shelf === 'finished' ? 'want' : shelf,
          today,
        }),
      shelf === 'finished' ? {} : { success: `Added to ${SHELF_LABELS[shelf]}` },
    )
    setIsSaving(false)
    if (!saved) return
    if (isWaiting) void addCoverLater(saved.value, book, picked.current)
    router.replace(shelf === 'finished' ? `/nook/books/${saved.value.id}/finish` : '/nook')
  }

  return (
    <NookLook cover={cover?.colours}>
      <NookPage>
        <form onSubmit={(event) => void save(event)} className="flex flex-1 flex-col gap-5">
          <NookHeader title="Pick a cover" back={{ onBack, label: 'Back to search' }} />
          <NookCoverPicker
            book={book}
            pages={wholeNumber(pages)}
            chosen={cover}
            onChoose={setCover}
            onBusy={setIsWaiting}
            onEdition={takePages}
          />
          <NookChoice
            label="Shelf"
            options={SHELF_OPTIONS}
            value={shelf}
            onChange={setShelf}
            className="justify-between gap-x-3"
          />
          <div className="flex items-end justify-between gap-6">
            <NookChoice
              label="Format"
              options={FORMAT_OPTIONS}
              value={format}
              onChange={setFormat}
            />
            <NookField
              label="Pages"
              inputMode="numeric"
              className="w-24"
              value={pages}
              onChange={(event) => setPages(event.target.value)}
            />
          </div>
          <Button type="submit" size="block" disabled={isSaving}>
            {shelf === 'finished' ? 'Next: rate it' : `Add to ${SHELF_LABELS[shelf]}`}
          </Button>
        </form>
      </NookPage>
    </NookLook>
  )
}

type Step = { at: 'find' } | { at: 'type'; title: string } | { at: 'cover'; book: FoundBook }

/** Adds a book: find it, pick its cover, and choose a shelf. */
export const NookAddScreen = () => {
  const [step, setStep] = useState<Step>({ at: 'find' })
  const toFind = () => setStep({ at: 'find' })
  const toCover = (book: FoundBook) => setStep({ at: 'cover', book })
  if (step.at === 'cover') return <PickCover book={step.book} onBack={toFind} />
  if (step.at === 'type') return <TypeIn title={step.title} onBack={toFind} onPick={toCover} />
  return <Find onPick={toCover} onType={(title) => setStep({ at: 'type', title })} />
}
