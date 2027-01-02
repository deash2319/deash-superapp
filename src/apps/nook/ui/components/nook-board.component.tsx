import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Book } from '../../domain/nook-book.entity'
import { placeLabel } from '../../domain/nook-book.entity'
import { NookCover } from './nook-cover.component'
import { lookStyle } from './nook-look.component'
import { NookSetPage } from './nook-progress.component'
import { NookSpine } from './nook-spine.component'

/** A wooden shelf: what stands on it, and its name along the edge. */
const Board = ({
  title,
  href,
  end,
  children,
}: {
  title: string
  href?: string
  end?: string
  children: ReactNode
}) => {
  const edge = (
    <>
      <h2 className="text-sm font-semibold">{title}</h2>
      {end && <span className="text-sm">{end}</span>}
    </>
  )
  const edgeClass =
    'flex min-h-9 items-center justify-between bg-(--nook-board) px-6 text-(--nook-on-board) outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'
  return (
    <section aria-label={title} className="-mx-6">
      <div className="[scrollbar-width:none] overflow-x-auto px-6 pt-5">{children}</div>
      {href ? (
        <Link href={href} className={edgeClass}>
          {edge}
        </Link>
      ) : (
        <div className={edgeClass}>{edge}</div>
      )}
    </section>
  )
}

/** The book being read, face out with a ribbon in it. */
export const NookNowBoard = ({
  book,
  isYours,
  streak,
}: {
  book: Book
  isYours: boolean
  streak: string | null
}) => (
  <Board title="Reading now">
    <div style={lookStyle(book.cover)} className="flex items-end gap-5">
      <Link
        href={`/nook/books/${book.id}`}
        aria-label={`Open ${book.title}`}
        className="relative shrink-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <NookCover book={book} className="w-33" />
        <span
          aria-hidden
          className="absolute -top-2 right-3 h-10 w-3.5 bg-(--nook-ribbon) [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1 self-center">
        <p className="font-(family-name:--nook-serif) text-2xl leading-tight font-medium text-balance">
          {placeLabel(book)}
        </p>
        {streak && <p className="text-sm text-muted-foreground">{streak}</p>}
        {isYours && <NookSetPage book={book} label="Update page" />}
      </div>
    </div>
  </Board>
)

type NookBoardProps = { title: string; href: string; books: readonly Book[] }

/** A shelf of spines, sliding sideways when it is full. The last one leans, as the last one does. */
export const NookBoard = ({ title, href, books }: NookBoardProps) => (
  <Board title={title} href={href} end={`${books.length} ${books.length === 1 ? 'book' : 'books'}`}>
    <ul className="flex min-h-48 w-max items-end gap-0.5 pr-8">
      {books.map((book, at) => (
        <li
          key={book.id}
          className={
            at > 1 && at === books.length - 1 ? 'ml-1 origin-bottom-left rotate-5' : undefined
          }
        >
          <Link
            href={`/nook/books/${book.id}`}
            aria-label={book.title}
            className="block rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <NookSpine book={book} />
          </Link>
        </li>
      ))}
    </ul>
  </Board>
)
