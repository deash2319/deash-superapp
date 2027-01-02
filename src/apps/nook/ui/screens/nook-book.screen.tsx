'use client'

import Link from 'next/link'
import { Button, buttonVariants } from '@/lib/ui/button'
import { FORMAT_LABELS, SHELF_LABELS } from '../../domain/nook.constants'
import { isSameBook, type Book } from '../../domain/nook-book.entity'
import { formatDay } from '../../domain/nook-day.entity'
import { noteWhere, type Note } from '../../domain/nook-note.entity'
import type { Review } from '../../domain/nook-review.entity'
import { NookBookTools, useNookMove } from '../components/nook-book-tools.component'
import { NookCover } from '../components/nook-cover.component'
import { NookAction, NookBack, NookLink } from '../components/nook-header.component'
import { NookLook } from '../components/nook-look.component'
import { NookNotHere } from '../components/nook-not-here.component'
import { NookNotes } from '../components/nook-notes.component'
import { NookHero, NookPage } from '../components/nook-page.component'
import { NookPlace, NookProgressActions } from '../components/nook-progress.component'
import { NookStars } from '../components/nook-stars.component'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { useNookLibrary, useNookToday } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'

type Found = NonNullable<ReturnType<typeof useNookBook>>

/** Smaller type for a long passage, so the cover below stays in sight. */
const quoteSize = (quote: string) => {
  if (quote.length > 220) return 'text-lg'
  return quote.length > 110 ? 'text-2xl' : 'text-[1.875rem]'
}

const Quote = ({ quote }: { quote: Note & { quote: string } }) => (
  <figure className="flex flex-col gap-2 pt-1">
    <blockquote
      className={`line-clamp-8 font-(family-name:--nook-serif) leading-[1.2] tracking-tight ${quoteSize(quote.quote)}`}
    >
      {`“${quote.quote}”`}
    </blockquote>
    <figcaption className="text-sm">{noteWhere(quote)}</figcaption>
  </figure>
)

const Top = ({ book, quote, isYours }: Pick<Found, 'book' | 'quote' | 'isYours'>) => (
  <NookHero className="flex flex-col gap-6 pb-6">
    <div className="flex items-center justify-between">
      <NookBack
        href={isYours ? '/nook' : '/nook/theirs'}
        label={isYours ? 'Back to Library' : 'Back to their books'}
      />
      <span className="text-sm font-semibold">{SHELF_LABELS[book.shelf]}</span>
    </div>
    {quote && <Quote quote={quote} />}
    <div className="flex items-end gap-4">
      <NookCover book={book} className="w-26" />
      <div className="min-w-0 flex-1">
        <h1 className="font-(family-name:--nook-serif) text-[1.75rem] leading-[1.1] font-medium tracking-tight wrap-anywhere">
          {book.title}
        </h1>
        <p className="mt-1.5">{book.author}</p>
        <p className="text-sm">
          {[
            book.pages !== null && `${book.pages} pages`,
            book.format === 'kobo' ? `on ${FORMAT_LABELS.kobo}` : 'on paper',
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="text-sm">{[book.genre, ...book.tags].filter(Boolean).join(', ')}</p>
      </div>
    </div>
  </NookHero>
)

const Finished = ({ book, review }: { book: Book; review: Review | null }) => {
  const today = useNookToday()
  return (
    <div className="flex flex-col gap-2">
      {review?.halfStars ? <NookStars halfStars={review.halfStars} /> : null}
      {review?.line && (
        <p className="font-(family-name:--nook-serif) text-2xl leading-snug">{review.line}</p>
      )}
      <p className="text-sm text-muted-foreground">
        {book.finishedOn && `Finished ${formatDay(book.finishedOn, today)}`}
        {review?.isHidden && '. Only you can see this rating.'}
      </p>
    </div>
  )
}

/** What you can do next with your own book, by the shelf it is on. */
const YourPlace = ({ book, review }: Pick<Found, 'book' | 'review'>) => {
  const move = useNookMove(book)
  if (book.shelf === 'finished') {
    return (
      <div className="flex flex-col gap-1">
        <Finished book={book} review={review} />
        <div className="flex justify-between">
          <NookLink href={`/nook/books/${book.id}/finish`}>
            {review ? 'Change rating' : 'Rate it'}
          </NookLink>
          <NookAction onClick={() => void move('reading')}>Read it again</NookAction>
        </div>
      </div>
    )
  }
  if (book.shelf !== 'reading') {
    return (
      <div className="flex flex-col gap-4">
        {book.page + book.chapter > 0 && <NookPlace book={book} />}
        <Button size="block" onClick={() => void move('reading')}>
          {book.page + book.chapter > 0 ? 'Carry on reading' : 'Start reading'}
        </Button>
        <NookLink className="self-center" href={`/nook/books/${book.id}/finish`}>
          I’ve read this already
        </NookLink>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <NookPlace book={book} />
      <NookProgressActions book={book} />
      <Link href={`/nook/books/${book.id}/finish`} className={buttonVariants({ size: 'block' })}>
        I finished it
      </Link>
    </div>
  )
}

/** The other person's place in their book, and a way to have it yourself. */
const TheirPlace = ({ book, review }: Pick<Found, 'book' | 'review'>) => {
  const { run } = useNookStore()
  const { books } = useNookLibrary()
  const mine = books.find((each) => isSameBook(each, book))
  return (
    <div className="flex flex-col gap-5">
      {book.shelf === 'finished' ? (
        <Finished book={book} review={review} />
      ) : (
        book.page + book.chapter > 0 && <NookPlace book={book} />
      )}
      {mine ? (
        <NookLink href={`/nook/books/${mine.id}`}>
          {`In your library too, ${SHELF_LABELS[mine.shelf].toLowerCase()}`}
        </NookLink>
      ) : (
        <Button
          size="block"
          onClick={() =>
            void run((app) => app.copyBook(book.id), { success: 'Added to your Want to read' })
          }
        >
          Add to my Want to read
        </Button>
      )}
    </div>
  )
}

/** One book, in the colours of its cover: a line you saved from it, where you are, your notes. */
export const NookBookScreen = ({ bookId }: { bookId: string }) => {
  const found = useNookBook(bookId)
  if (!found) return <NookNotHere what="book" />
  const { book, notes, quote, review, isYours, partnerName } = found
  const Place = isYours ? YourPlace : TheirPlace
  return (
    <NookLook cover={book.cover}>
      <Top book={book} quote={quote} isYours={isYours} />
      <NookPage className="gap-6 pt-5">
        <Place book={book} review={review} />
        <NookNotes book={book} notes={notes} isYours={isYours} partnerName={partnerName} />
        {isYours && <NookBookTools book={book} />}
      </NookPage>
    </NookLook>
  )
}
