import Link from 'next/link'
import { placeLabel, type Book } from '../../domain/nook-book.entity'
import { NookCover } from './nook-cover.component'
import { lookStyle } from './nook-look.component'
import { NookBar, NookSetPage } from './nook-progress.component'

/** The book being read, large, with where its reader is. Tap it to open it. */
export const NookNow = ({ book, isYours }: { book: Book; isYours: boolean }) => (
  <section
    aria-label={`Reading now: ${book.title}`}
    style={lookStyle(book.cover)}
    className="flex gap-5"
  >
    <Link
      href={`/nook/books/${book.id}`}
      aria-label={`Open ${book.title}`}
      className="shrink-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <NookCover book={book} className="w-36" />
    </Link>
    <div className="flex min-w-0 flex-1 flex-col">
      <h2 className="font-(family-name:--nook-serif) text-[1.625rem] leading-[1.12] font-medium tracking-tight wrap-anywhere">
        {book.title}
      </h2>
      <p className="mt-1.5 text-muted-foreground">{book.author}</p>
      <div className="mt-auto flex flex-col gap-2 pt-4">
        <p className="text-[0.9375rem] font-semibold">{placeLabel(book)}</p>
        <NookBar book={book} />
        {isYours && <NookSetPage book={book} label="Update page" />}
      </div>
    </div>
  </section>
)
