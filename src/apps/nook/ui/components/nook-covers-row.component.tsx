import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { Book } from '../../domain/nook-book.entity'
import type { Review } from '../../domain/nook-review.entity'
import { NookCover } from './nook-cover.component'
import { NookStars } from './nook-stars.component'

type NookCoversRowProps = {
  title: string
  /** Where the heading leads: the whole shelf, to search and sort. */
  href: string
  books: readonly Book[]
  /** Given, each book shows its stars. */
  reviews?: readonly Review[]
}

/** A shelf as a heading and its covers, which slide sideways on a phone. */
export const NookCoversRow = ({ title, href, books, reviews }: NookCoversRowProps) => (
  <section aria-label={title} className="flex flex-col gap-1">
    <Link
      href={href}
      aria-label={`${title}, ${books.length} ${books.length === 1 ? 'book' : 'books'}, see all`}
      className="flex min-h-11 items-center justify-between rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <h2 className="font-(family-name:--nook-serif) text-xl font-medium">{title}</h2>
      <span className="text-sm text-muted-foreground tabular-nums">{books.length}</span>
    </Link>
    <ul className="-mx-6 flex [scrollbar-width:none] snap-x scroll-px-6 gap-3.5 overflow-x-auto px-6 pb-4">
      {books.map((book) => {
        const halfStars = reviews?.find((review) => review.bookId === book.id)?.halfStars
        return (
          <li key={book.id} className="shrink-0 snap-start">
            <Link
              href={`/nook/books/${book.id}`}
              aria-label={book.title}
              className={cn(
                'flex w-22 flex-col gap-2 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              )}
            >
              <NookCover book={book} className="w-full" />
              {halfStars ? <NookStars halfStars={halfStars} /> : null}
            </Link>
          </li>
        )
      })}
    </ul>
  </section>
)
