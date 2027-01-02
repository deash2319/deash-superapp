'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { noteWhere, quotesIn } from '../../domain/nook-note.entity'
import { NookHeader } from '../components/nook-header.component'
import { lookStyle } from '../components/nook-look.component'
import { NookPage } from '../components/nook-page.component'
import { useNookLibrary } from '../hooks/use-nook-library.hook'

/** Worth a search field only once there are more than fit a screen or two. */
const MANY = 6

/** Every line you saved, newest first, each in the colours of its book. */
export const NookQuotesScreen = () => {
  const { notes, books } = useNookLibrary()
  const [search, setSearch] = useState('')
  const quotes = quotesIn(notes).flatMap((note) => {
    const book = books.find((each) => each.id === note.bookId)
    return book ? [{ note, book }] : []
  })
  const wanted = search.trim().toLowerCase()
  const shown = quotes.filter(({ note, book }) =>
    `${note.quote} ${book.title} ${book.author}`.toLowerCase().includes(wanted),
  )
  return (
    <NookPage className="gap-4">
      <NookHeader title="Quotes" back={{ href: '/nook', label: 'Back to Library' }} />
      {quotes.length > MANY && (
        <input
          type="search"
          aria-label="Search quotes"
          placeholder="A word, or a book"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 w-full border-b-2 border-foreground bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      )}
      {quotes.length === 0 && (
        <EmptyState
          title="No quotes yet"
          message="Open a book, press Add note and type a line you want to keep."
        />
      )}
      {quotes.length > 0 && shown.length === 0 && (
        <p role="status" className="text-muted-foreground">
          No quotes match.
        </p>
      )}
      <ul className="-mx-6 flex flex-col lg:mx-0">
        {shown.map(({ note, book }) => (
          <li key={note.id}>
            <Link
              href={`/nook/books/${book.id}`}
              style={lookStyle(book.cover)}
              className="block bg-(--nook-cover) px-6 pt-5 pb-4 text-(--nook-cover-ink) outline-none focus-visible:ring-3 focus-visible:ring-current/60 focus-visible:ring-inset"
            >
              <blockquote className="font-(family-name:--nook-serif) text-2xl leading-[1.22] tracking-tight wrap-anywhere">
                {`“${note.quote}”`}
              </blockquote>
              <p className="mt-2 text-sm">{`${book.title}, ${noteWhere(note).toLowerCase()}`}</p>
            </Link>
          </li>
        ))}
      </ul>
    </NookPage>
  )
}
