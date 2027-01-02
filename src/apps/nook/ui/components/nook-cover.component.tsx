import { cn } from '@/lib/utils'
import type { Book } from '../../domain/nook-book.entity'
import { lookStyle } from './nook-look.component'
import { NookPicture } from './nook-picture.component'

export type CoveredBook = Pick<Book, 'title' | 'author' | 'cover' | 'coverSrc'>

/**
 * A book's cover; its class sets the width. Without a picture, or when the picture will not load,
 * it is a plain one in the book's colours with its title, sized to the cover (`cqw`).
 */
export const NookCover = ({ book, className }: { book: CoveredBook; className?: string }) => (
  <span
    style={lookStyle(book.cover)}
    className={cn(
      '@container relative block aspect-2/3 shrink-0 overflow-hidden rounded-[2px_5px_5px_2px] bg-(--nook-cover) text-(--nook-cover-ink) shadow-(--nook-shadow)',
      className,
    )}
  >
    <span
      aria-hidden
      className="absolute inset-0 flex flex-col justify-between overflow-hidden p-[9cqw] text-left"
    >
      <span className="font-(family-name:--nook-serif) text-[14cqw] leading-[1.08] font-medium wrap-anywhere">
        {book.title}
      </span>
      <span className="truncate text-[7.5cqw]">{book.author}</span>
    </span>
    <NookPicture
      key={book.coverSrc}
      src={book.coverSrc}
      className="absolute inset-0 size-full object-cover"
    />
    {/* The fold beside the spine. */}
    <span aria-hidden className="absolute inset-y-0 left-[3%] w-[1.5%] bg-overlay opacity-30" />
  </span>
)
