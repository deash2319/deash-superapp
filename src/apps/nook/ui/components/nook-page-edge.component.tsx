import type { Book } from '../../domain/nook-book.entity'
import type { Note } from '../../domain/nook-note.entity'

const percentOf = (page: number, pages: number) => Math.min(100, (page / pages) * 100)

/** Pages seen from the side, as thin lines of one colour. */
const LINES =
  'absolute inset-0 bg-[repeating-linear-gradient(90deg,currentColor_0_1.5px,transparent_1.5px_4px)]'

type NookPageEdgeProps = { book: Pick<Book, 'page'> & { pages: number }; notes: readonly Note[] }

/**
 * The book from its page side: read pages in its colour, a ribbon where the reader is, and a mark
 * under each page with a note. The list below says the same in words, so this is only a picture.
 */
export const NookPageEdge = ({ book: { page, pages }, notes }: NookPageEdgeProps) => {
  const here = percentOf(page, pages)
  const marked = [...new Set(notes.flatMap((note) => (note.page === null ? [] : [note.page])))]
  return (
    <div aria-hidden className="flex flex-col gap-1">
      <div className="relative h-7">
        <span
          className="absolute -translate-x-1/2 font-(family-name:--nook-serif) text-xl font-medium text-primary tabular-nums"
          // Kept off the edges, where half the number would be cut.
          style={{ left: `clamp(1.25rem, ${here}%, calc(100% - 1.25rem))` }}
        >
          {page}
        </span>
      </div>
      <div className="relative h-22 text-muted-foreground/50">
        <span className={LINES} />
        <span
          className="absolute inset-y-0 left-0 overflow-hidden bg-background text-primary"
          style={{ width: `${here}%` }}
        >
          <span className={LINES} />
        </span>
        <span
          className="absolute inset-y-0 w-1 -translate-x-1/2 bg-(--nook-ribbon)"
          style={{ left: `${here}%` }}
        />
      </div>
      <div className="relative h-2.5">
        {marked.map((each) => (
          <span
            key={each}
            className="absolute size-2.5 -translate-x-1/2 bg-foreground [clip-path:polygon(50%_0,100%_100%,0_100%)]"
            style={{ left: `${percentOf(each, pages)}%` }}
          />
        ))}
      </div>
      <div className="flex justify-between text-sm text-muted-foreground tabular-nums">
        <span>Page 1</span>
        <span>{pages}</span>
      </div>
    </div>
  )
}
