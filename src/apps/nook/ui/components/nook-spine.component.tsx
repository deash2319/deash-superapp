import { cn } from '@/lib/utils'
import { spineHeight, spineWidth } from '../../domain/nook-spine.entity'
import type { Book } from '../../domain/nook-book.entity'
import { lookStyle } from './nook-look.component'
import { NookPicture } from './nook-picture.component'

type NookSpineProps = {
  book: Pick<Book, 'id' | 'title' | 'pages' | 'cover' | 'coverSrc'>
  /** Times its size on the shelf, such as beside a large cover. */
  scale?: number
  className?: string
}

/** How wide a letter is, as a share of its size, in the semibold serif. */
const LETTER = 0.6
const SMALLEST = 10
const LARGEST = 20

/** The biggest type whose title fits the spine, above the picture at its foot. */
const typeSize = (title: string, width: number, height: number, hasPicture: boolean) => {
  const room = height - (hasPicture ? width : 0) - 20
  return Math.max(SMALLEST, Math.min(width * 0.5, LARGEST, room / (title.length * LETTER)))
}

/**
 * A book's spine, made from its cover: its colour, its second colour for the title, and a slice of
 * the picture at the foot. As thick as the book is long.
 */
export const NookSpine = ({ book, scale = 1, className }: NookSpineProps) => {
  const width = spineWidth(book.pages)
  const height = spineHeight(book.id)
  const size = typeSize(book.title, width, height, Boolean(book.coverSrc))
  return (
    <span
      style={{
        ...lookStyle(book.cover),
        width: width * scale,
        height: height * scale,
        fontSize: size * scale,
      }}
      className={cn(
        'relative flex shrink-0 flex-col items-center overflow-hidden rounded-[2px] bg-(--nook-cover) pt-2 font-(family-name:--nook-serif) leading-none font-semibold text-(--nook-cover-ink) shadow-(--nook-shadow)',
        className,
      )}
    >
      <span className="line-clamp-1 flex-1 [writing-mode:vertical-rl]">{book.title}</span>
      {book.coverSrc && (
        <span aria-hidden className="relative mt-1.5 block aspect-square w-full overflow-hidden">
          {/* The lower middle of the cover: its picture, under the title. */}
          <NookPicture
            key={book.coverSrc}
            src={book.coverSrc}
            className="absolute bottom-0 left-1/2 h-auto w-[190%] max-w-none -translate-x-1/2"
          />
        </span>
      )}
      {/* The round of a spine: a little darker at both edges. */}
      <span
        aria-hidden
        className="absolute inset-0 bg-linear-to-r from-overlay via-transparent to-overlay opacity-50"
      />
    </span>
  )
}
