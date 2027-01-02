import Link from 'next/link'
import type { Book } from '../../domain/nook-book.entity'
import { spineHeight, spineWidth } from '../../domain/nook-spine.entity'
import { lookStyle } from './nook-look.component'

/** More than this and the pile would push the numbers off a phone. */
const SHOWN = 7

/** Lying down, a spine's height is its length; this fits the longest on a narrow phone. */
const LONGER = 1.35
const THINNER = 0.72

/** How far each book sits from the one below, as a pile put down by hand does. */
const SHIFTS = [14, 2, 10, 20, 6]

/** Finished books lying on each other, the last one finished on top. */
export const NookPile = ({ books }: { books: readonly Book[] }) => {
  const newestFirst = [...books].reverse()
  const more = newestFirst.length - SHOWN
  return (
    <div className="flex flex-col">
      {more > 0 && <p className="pb-2 text-sm">{`and ${more} more under these`}</p>}
      <ul className="flex flex-col pl-3">
        {newestFirst.slice(0, SHOWN).map((book, at, shown) => (
          <li key={book.id} style={{ marginLeft: SHIFTS[(shown.length - at) % SHIFTS.length] }}>
            <Link
              href={`/nook/books/${book.id}`}
              style={{
                ...lookStyle(book.cover),
                width: spineHeight(book.id) * LONGER,
                height: Math.max(26, spineWidth(book.pages) * THINNER),
              }}
              className="relative flex max-w-full items-center justify-center overflow-hidden rounded-[2px] bg-(--nook-cover) px-3 text-(--nook-cover-ink) outline-none focus-visible:ring-3 focus-visible:ring-current focus-visible:ring-inset"
            >
              <span className="truncate font-(family-name:--nook-serif) text-sm font-semibold">
                {book.title}
              </span>
              <span
                aria-hidden
                className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-overlay"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
