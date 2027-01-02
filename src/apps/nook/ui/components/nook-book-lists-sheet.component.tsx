'use client'

import { useState } from 'react'
import type { Book } from '../../domain/nook-book.entity'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookFormSheet } from './nook-form-sheet.component'
import { NookAction } from './nook-header.component'
import { listColour, NookListSheet } from './nook-list-sheet.component'

type NookBookListsSheetProps = { book: Book; isOpen: boolean; onClose: () => void }

/** Which of your lists a book is on. Each tick saves by itself. */
export const NookBookListsSheet = ({ book, isOpen, onClose }: NookBookListsSheetProps) => {
  const { run } = useNookStore()
  const { lists } = useNookLibrary()
  const [isMaking, setIsMaking] = useState(false)
  const onLists = lists
    .filter((list) => list.books.some((each) => each.id === book.id))
    .map((list) => list.id)

  const toggle = (listId: string, isOn: boolean) => {
    const listIds = isOn ? [...onLists, listId] : onLists.filter((id) => id !== listId)
    void run((app) => app.setBookLists({ bookId: book.id, listIds }), {
      show: (data) => ({
        ...data,
        listBooks: [
          ...data.listBooks.filter(
            (entry) => !(entry.listId === listId && entry.bookId === book.id),
          ),
          // Its real id comes with the next read.
          ...(isOn
            ? [{ id: `${listId}-${book.id}`, ownerId: data.personId, listId, bookId: book.id }]
            : []),
        ],
      }),
    })
  }

  return (
    <>
      <NookFormSheet title="Lists" isOpen={isOpen && !isMaking} onClose={onClose}>
        {lists.length === 0 && (
          <p className="text-muted-foreground">You have no lists yet. Make the first one.</p>
        )}
        <ul className="flex flex-col">
          {lists.map((list) => (
            <li key={list.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-4">
                <span
                  aria-hidden
                  className="h-7 w-1.5"
                  style={{ background: listColour(list.colour) }}
                />
                <span className="flex-1 truncate font-(family-name:--nook-serif) text-lg font-medium">
                  {list.name}
                </span>
                <input
                  type="checkbox"
                  className="size-5 accent-(--primary)"
                  checked={onLists.includes(list.id)}
                  onChange={(event) => toggle(list.id, event.target.checked)}
                />
              </label>
            </li>
          ))}
        </ul>
        <NookAction className="self-start" onClick={() => setIsMaking(true)}>
          New list
        </NookAction>
      </NookFormSheet>
      {isMaking && <NookListSheet list={null} isOpen onClose={() => setIsMaking(false)} />}
    </>
  )
}
