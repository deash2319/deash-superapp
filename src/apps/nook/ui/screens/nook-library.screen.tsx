'use client'

import { PlusIcon, SearchIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { buttonVariants } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import { useIsDesktop } from '@/lib/ui/use-is-desktop.hook'
import Link from 'next/link'
import { SHELF_LABELS } from '../../domain/nook.constants'
import { yearOf } from '../../domain/nook-day.entity'
import { onThisShelf } from '../../domain/nook-library.entity'
import { noteWhere, quotesIn } from '../../domain/nook-note.entity'
import { statsFor } from '../../domain/nook-stats.entity'
import { streakLabel } from '../../domain/nook-streak.entity'
import { NookBoard, NookNowBoard } from '../components/nook-board.component'
import { NookCoversRow } from '../components/nook-covers-row.component'
import {
  NookHeader,
  NookHeading,
  NookIconLink,
  NookLink,
} from '../components/nook-header.component'
import { NookLists } from '../components/nook-lists.component'
import { NookNow } from '../components/nook-now.component'
import { NookPage } from '../components/nook-page.component'
import { LIBRARY_VIEWS, NookViewToggle } from '../components/nook-view-toggle.component'
import { useNookLibrary, type NookLibrary } from '../hooks/use-nook-library.hook'
import { possessive, useNookPartner } from '../hooks/use-nook-people.hook'
import { useNookView } from '../hooks/use-nook-view.hook'

const NEXT_SHELVES = ['want', 'finished', 'stopped'] as const

type PartProps = { library: NookLibrary; name: string | null }

const Reading = ({ library, asShelf }: PartProps & { asShelf: boolean }) => {
  const { reading, isYours, streak } = library
  const words = isYours ? streakLabel(streak) : null
  if (reading.length === 0) {
    return (
      <p className="py-4 text-muted-foreground">
        {isYours
          ? 'Nothing on the go. Open a book you want to read to start it.'
          : 'Between books.'}
      </p>
    )
  }
  if (asShelf) {
    return reading.map((book, at) => (
      <NookNowBoard key={book.id} book={book} isYours={isYours} streak={at === 0 ? words : null} />
    ))
  }
  return (
    <div className="flex flex-col gap-6">
      {reading.map((book) => (
        <NookNow key={book.id} book={book} isYours={isYours} />
      ))}
      {words && <p className="text-sm text-muted-foreground">{words}</p>}
    </div>
  )
}

const Shelves = ({ library, asShelf }: PartProps & { asShelf: boolean }) => {
  const Shelf = asShelf ? NookBoard : NookCoversRow
  return NEXT_SHELVES.map((shelf) => {
    const books = onThisShelf(library.books, shelf)
    if (books.length === 0) return null
    return (
      <Shelf
        key={shelf}
        title={SHELF_LABELS[shelf]}
        href={library.isYours ? `/nook/shelf/${shelf}` : `/nook/theirs/${shelf}`}
        books={books}
        reviews={shelf === 'finished' ? library.reviews : undefined}
      />
    )
  })
}

const LatestQuote = ({ library }: PartProps) => {
  const quotes = quotesIn(library.notes)
  const quote = quotes[0]
  const book = library.books.find(({ id }) => id === quote?.bookId)
  if (!quote || !book || !library.isYours) return null
  return (
    <section aria-label="Quotes">
      <NookHeading end={<NookLink href="/nook/quotes">{`See all ${quotes.length}`}</NookLink>}>
        Quotes
      </NookHeading>
      <blockquote className="font-(family-name:--nook-serif) text-2xl leading-snug">
        {`“${quote.quote}”`}
      </blockquote>
      <p className="mt-2 text-sm text-muted-foreground">
        {`${book.title}, ${noteWhere(quote).toLowerCase()}`}
      </p>
    </section>
  )
}

/** This year against the goal, beside the book being read: a laptop has the room. */
const YearSoFar = ({ library }: PartProps) => {
  const year = yearOf(library.today)
  const { finished } = statsFor(library.books, library.reviews, year)
  const goal = library.goals.find((each) => each.year === year)
  return (
    <p className="flex items-center gap-4">
      <span className="font-(family-name:--nook-serif) text-6xl leading-none font-medium">
        {finished.length}
      </span>
      <span className="text-muted-foreground">
        {goal ? `of ${goal.books} books this year` : 'finished this year'}
      </span>
    </p>
  )
}

const Wide = ({ header, ...props }: PartProps & { header: ReactNode; asShelf: boolean }) => (
  <main
    data-desktop
    className="flex flex-1 flex-col gap-6 px-10 pt-[calc(1.75rem+var(--theme-pill-room,0px))] pb-10"
  >
    {header}
    <div className="grid grid-cols-[minmax(20rem,26rem)_minmax(0,1fr)] gap-x-16">
      <div className="flex flex-col gap-9">
        <Reading {...props} />
        <YearSoFar {...props} />
        <NookLists {...props.library} title={props.library.isYours ? 'My lists' : 'Lists'} />
        <LatestQuote {...props} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Shelves {...props} />
      </div>
    </div>
  </main>
)

const NoBooks = ({ library, name }: PartProps) =>
  library.isYours ? (
    <EmptyState
      title="Your shelves are empty"
      message="Add what you are reading now, then a few you want to read."
      action={
        <Link href="/nook/add" className={buttonVariants()}>
          Add a book
        </Link>
      }
    />
  ) : (
    <EmptyState title={`${name ?? 'Your partner'} has not added a book yet`} />
  )

/**
 * Someone's library: what they are reading, then their shelves, as covers or as spines. Yours
 * also has your lists, a quote and the way to add a book; the other person's is only to look at.
 */
const Library = ({ library, name }: PartProps) => {
  const isDesktop = useIsDesktop()
  const [asShelf, setAsShelf] = useNookView('library')
  const { isYours } = library
  const header = (
    <NookHeader
      title={isYours ? 'Library' : `${possessive(name ?? 'Partner')} books`}
      actions={
        library.books.length > 0 ? (
          <>
            <NookViewToggle
              label="Show books as"
              views={LIBRARY_VIEWS}
              isSecond={asShelf}
              onChange={setAsShelf}
            />
            <NookIconLink
              label="Search books"
              href={isYours ? '/nook/shelf/all' : '/nook/theirs/all'}
            >
              <SearchIcon aria-hidden className="size-5.5" />
            </NookIconLink>
            {isYours && (
              <NookIconLink label="Add a book" href="/nook/add">
                <PlusIcon aria-hidden className="-mr-2 size-6" />
              </NookIconLink>
            )}
          </>
        ) : undefined
      }
    />
  )
  const parts = { library, name, asShelf }
  if (library.books.length === 0) {
    return (
      <NookPage>
        {header}
        <NoBooks {...parts} />
        {isYours && <NookLink href="/nook/settings">Settings and feedback</NookLink>}
      </NookPage>
    )
  }
  if (isDesktop) return <Wide {...parts} header={header} />
  return (
    <NookPage className="gap-5">
      {header}
      {!isYours && (
        <p className="-mt-4 text-sm text-muted-foreground">
          {`You can look, but only ${name ?? 'they'} can change them.`}
        </p>
      )}
      <Reading {...parts} />
      <div className={asShelf ? 'flex flex-col' : 'flex flex-col gap-2'}>
        <Shelves {...parts} />
      </div>
      <NookLists {...library} title={isYours ? 'My lists' : 'Lists'} />
      <LatestQuote {...parts} />
      {isYours && <NookLink href="/nook/settings">Settings and feedback</NookLink>}
    </NookPage>
  )
}

/** Your own library: where Nook opens. */
export const NookLibraryScreen = () => <Library library={useNookLibrary()} name={null} />

/** The other person's library. */
export const NookTheirsScreen = () => {
  const partner = useNookPartner()
  // With nobody else in the household there is no library to ask for, so an id no row has.
  const library = useNookLibrary(partner?.id ?? 'nobody')
  return <Library library={library} name={partner?.name ?? null} />
}
