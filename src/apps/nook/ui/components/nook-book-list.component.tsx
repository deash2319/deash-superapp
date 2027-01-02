'use client'

import { ChevronDownIcon, SearchIcon } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { SHELF_LABELS } from '../../domain/nook.constants'
import { matchesSearch, placeLabel, type Book } from '../../domain/nook-book.entity'
import { formatDay, type DateKey } from '../../domain/nook-day.entity'
import {
  filterBooks,
  filterCount,
  NO_FILTER,
  SORT_LABELS,
  sortBooks,
  SORTS,
  type Sort,
} from '../../domain/nook-library.entity'
import type { Review } from '../../domain/nook-review.entity'
import { NookCover } from './nook-cover.component'
import { NookFilterSheet } from './nook-filter-sheet.component'
import { NookAction, NookHeader, type Back } from './nook-header.component'
import { NookStars } from './nook-stars.component'

/** What matters about a book in a list, by the shelf it is on. */
const factOf = (book: Book, today: DateKey, showShelf: boolean) => {
  const pages = book.pages === null ? null : `${book.pages} pages`
  const shelfFacts = {
    reading: placeLabel(book),
    want: pages,
    stopped: book.page + book.chapter > 0 ? `Stopped at ${placeLabel(book).toLowerCase()}` : pages,
    finished: [pages, book.finishedOn && `finished ${formatDay(book.finishedOn, today)}`]
      .filter(Boolean)
      .join(', '),
  }
  return [
    showShelf && book.shelf !== 'finished' && SHELF_LABELS[book.shelf],
    shelfFacts[book.shelf],
  ]
    .filter(Boolean)
    .join(', ')
}

type NookBookListProps = {
  title: string
  back: Back
  books: readonly Book[]
  reviews: readonly Review[]
  today: DateKey
  /** Opened to look for something: the search field is there from the start. */
  startsSearching?: boolean
  /** Books from several shelves, so each says which. */
  showShelf?: boolean
  empty: string
  /** Under the title, such as a list's own actions. */
  children?: ReactNode
}

/** Books as rows, with a search, one sort and one filter button. */
export const NookBookList = ({
  title,
  back,
  books,
  reviews,
  today,
  startsSearching = false,
  showShelf = false,
  empty,
  children,
}: NookBookListProps) => {
  const [search, setSearch] = useState<string | null>(startsSearching ? '' : null)
  const [sort, setSort] = useState<Sort>('newest')
  const [filter, setFilter] = useState(NO_FILTER)
  const [isFiltering, setIsFiltering] = useState(false)
  const shown = sortBooks(
    filterBooks(books, filter, reviews).filter((book) => matchesSearch(book, search ?? '')),
    sort,
    reviews,
  )
  const filters = filterCount(filter)

  return (
    <>
      <NookHeader
        title={title}
        back={back}
        actions={
          <button
            type="button"
            aria-label="Search"
            aria-expanded={search !== null}
            onClick={() => setSearch(search === null ? '' : null)}
            className="-mr-2.5 flex size-11 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
          >
            <SearchIcon aria-hidden className="size-5.5" />
          </button>
        }
      />
      {children}
      {search !== null && (
        <input
          type="search"
          autoFocus
          aria-label="Search these books"
          placeholder="Title, author, genre or tag"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 w-full border-b-2 border-foreground bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      )}
      {books.length > 1 && (
        <div className="flex gap-7">
          <label className="relative inline-flex h-11 items-center gap-1 rounded-sm font-semibold text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
            {SORT_LABELS[sort]}
            <ChevronDownIcon aria-hidden className="size-4" />
            <select
              aria-label="Sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
              className="absolute inset-0 cursor-pointer text-base text-foreground opacity-0"
            >
              {SORTS.map((value) => (
                <option key={value} value={value}>
                  {SORT_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <NookAction onClick={() => setIsFiltering(true)}>
            {filters === 0 ? 'Filter' : `Filter, ${filters} on`}
          </NookAction>
        </div>
      )}
      <NookFilterSheet
        books={books}
        filter={filter}
        count={shown.length}
        onChange={setFilter}
        isOpen={isFiltering}
        onClose={() => setIsFiltering(false)}
      />
      {shown.length === 0 && (
        <p role="status" className="py-4 text-muted-foreground">
          {books.length === 0 ? empty : 'No books match.'}
        </p>
      )}
      <ul className="flex flex-col gap-6 pt-2">
        {shown.map((book) => {
          const halfStars = reviews.find((review) => review.bookId === book.id)?.halfStars
          return (
            <li key={book.id}>
              <Link
                href={`/nook/books/${book.id}`}
                className="flex items-center gap-4.5 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
              >
                <NookCover book={book} className="w-19" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-(family-name:--nook-serif) text-[1.375rem] leading-tight font-medium wrap-anywhere">
                    {book.title}
                  </span>
                  <span className="text-sm text-muted-foreground">{book.author}</span>
                  {halfStars ? <NookStars halfStars={halfStars} /> : null}
                  <span className="text-sm text-muted-foreground">
                    {factOf(book, today, showShelf)}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
