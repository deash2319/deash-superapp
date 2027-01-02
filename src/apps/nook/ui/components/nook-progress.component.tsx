'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { QUICK_PAGES } from '../../domain/nook.constants'
import { placeLabel, shareRead, type Book } from '../../domain/nook-book.entity'
import { useNookProgress } from '../hooks/use-nook-progress.hook'
import { NookField, wholeNumber } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'
import { NookAction } from './nook-header.component'

/** How far along a book is, as a thin line. Nothing when its length is not known. */
export const NookBar = ({ book }: { book: Pick<Book, 'page' | 'pages'> }) => {
  const share = shareRead(book)
  if (share === null) return null
  const percent = Math.round(share * 100)
  return (
    <div
      role="progressbar"
      aria-label="How much is read"
      aria-valuenow={percent}
      className="h-1 w-full overflow-hidden rounded-full bg-border"
    >
      <div
        className="h-full bg-primary transition-[width] duration-(--motion-normal) ease-standard"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

const PageForm = ({ book, onDone }: { book: Book; onDone: () => void }) => {
  const { goTo } = useNookProgress(book)
  const [page, setPage] = useState(String(book.page || ''))
  const [chapter, setChapter] = useState(String(book.chapter || ''))
  const isPast = book.pages !== null && (wholeNumber(page) ?? 0) > book.pages

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (isPast) return
    onDone()
    void goTo({
      page: wholeNumber(page) ?? book.page,
      chapter: wholeNumber(chapter) ?? book.chapter,
    })
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-6">
        <NookField
          label={book.pages === null ? 'Page' : `Page, of ${book.pages}`}
          inputMode="numeric"
          autoFocus
          value={page}
          onChange={(event) => setPage(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
        <NookField
          label="Chapter"
          inputMode="numeric"
          value={chapter}
          onChange={(event) => setChapter(event.target.value)}
        />
      </div>
      {isPast && (
        <p role="alert" className="text-sm text-destructive">
          {`This book ends on page ${book.pages}. Change that under Edit details if it is wrong.`}
        </p>
      )}
      <Button type="submit" size="block" disabled={isPast}>
        Save
      </Button>
    </form>
  )
}

/** Opens a small sheet to type the page and chapter. */
export const NookSetPage = ({ book, label }: { book: Book; label: string }) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <NookAction onClick={() => setIsOpen(true)}>{label}</NookAction>
      <NookFormSheet title="Where are you?" isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <PageForm book={book} onDone={() => setIsOpen(false)} />
      </NookFormSheet>
    </>
  )
}

/** Set page, +10 pages and +1 chapter. Chapters are counted on their own: no page moves. */
export const NookProgressActions = ({ book }: { book: Book }) => {
  const { addPages, addChapter } = useNookProgress(book)
  return (
    <div className="flex justify-between">
      <NookSetPage book={book} label="Set page" />
      <NookAction
        disabled={book.pages !== null && book.page >= book.pages}
        onClick={() => void addPages()}
      >
        {`+${QUICK_PAGES} pages`}
      </NookAction>
      <NookAction onClick={() => void addChapter()}>+1 chapter</NookAction>
    </div>
  )
}

/** Where someone is in a book, its length, and the line between. */
export const NookPlace = ({ book }: { book: Book }) => (
  <div className="flex flex-col gap-2">
    <p className="flex justify-between">
      <span className="font-semibold">{placeLabel(book)}</span>
      {book.pages !== null && (
        <span className="text-muted-foreground tabular-nums">{`of ${book.pages}`}</span>
      )}
    </p>
    <NookBar book={book} />
  </div>
)
