'use client'

import { SHELF_LABELS, SHELVES, type Shelf } from '../../domain/nook.constants'
import { onThisShelf } from '../../domain/nook-library.entity'
import { NookBookList } from '../components/nook-book-list.component'
import { NookNotHere } from '../components/nook-not-here.component'
import { NookPage } from '../components/nook-page.component'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { possessive, useNookPartner } from '../hooks/use-nook-people.hook'

/** A whole library, for searching. */
const ALL = 'all'

const isShelf = (value: string): value is Shelf => (SHELVES as readonly string[]).includes(value)

type NookShelfScreenProps = {
  /** From the address: one of the shelves, or `all`. */
  shelf: string
  /** The other person's shelf, to look at. */
  isTheirs?: boolean
}

/** One shelf in full, or every book someone has, to search, sort and filter. */
export const NookShelfScreen = ({ shelf, isTheirs = false }: NookShelfScreenProps) => {
  const partner = useNookPartner()
  const library = useNookLibrary(isTheirs ? (partner?.id ?? 'nobody') : undefined)
  if (shelf !== ALL && !isShelf(shelf)) return <NookNotHere what="shelf" />
  const name = shelf === ALL ? 'All books' : SHELF_LABELS[shelf]
  const owner = isTheirs && partner ? possessive(partner.name) : null
  return (
    <NookPage className="gap-2">
      <NookBookList
        title={owner && shelf === ALL ? `${owner} books` : name}
        back={
          isTheirs
            ? { href: '/nook/theirs', label: `Back to ${owner ?? 'their'} books` }
            : { href: '/nook', label: 'Back to Library' }
        }
        books={shelf === ALL ? library.books : onThisShelf(library.books, shelf)}
        reviews={library.reviews}
        today={library.today}
        startsSearching={shelf === ALL}
        showShelf={shelf === ALL}
        empty="No books here yet."
      />
    </NookPage>
  )
}
