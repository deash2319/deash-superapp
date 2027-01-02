'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { NookLibrary } from '../hooks/use-nook-library.hook'
import { NookCover } from './nook-cover.component'
import { NookAction, NookHeading } from './nook-header.component'
import { listColour, NookListSheet } from './nook-list-sheet.component'

const COVERS_SHOWN = 3

type NookListsProps = Pick<NookLibrary, 'lists' | 'isYours'> & { title: string }

/** Someone's own lists, each with its colour down the side and a few of its covers. */
export const NookLists = ({ lists, isYours, title }: NookListsProps) => {
  const [isMaking, setIsMaking] = useState(false)
  if (!isYours && lists.length === 0) return null
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <NookHeading
        end={isYours && <NookAction onClick={() => setIsMaking(true)}>New list</NookAction>}
      >
        {title}
      </NookHeading>
      {lists.length === 0 && (
        <p className="text-muted-foreground">
          Group books your own way, such as Holiday reads or Made me cry.
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {lists.map((list) => (
          <li key={list.id}>
            <Link
              href={`/nook/lists/${list.id}`}
              style={{ borderColor: listColour(list.colour) }}
              className="flex min-h-18 items-center justify-between gap-3 border-l-6 pl-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="min-w-0">
                <span className="block truncate font-(family-name:--nook-serif) text-xl font-medium">
                  {list.name}
                </span>
                <span className="text-sm text-muted-foreground">
                  {`${list.books.length} ${list.books.length === 1 ? 'book' : 'books'}`}
                </span>
              </span>
              <span className="flex shrink-0 gap-2">
                {list.books.slice(0, COVERS_SHOWN).map((book) => (
                  <NookCover key={book.id} book={book} className="w-11" />
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {isMaking && <NookListSheet list={null} isOpen onClose={() => setIsMaking(false)} />}
    </section>
  )
}
