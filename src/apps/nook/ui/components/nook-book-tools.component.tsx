'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { SHELF_LABELS } from '../../domain/nook.constants'
import { onShelf, type Book } from '../../domain/nook-book.entity'
import { useNookToday } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookBookListsSheet } from './nook-book-lists-sheet.component'
import { NookBookSheet } from './nook-book-sheet.component'
import { NookAction, NookLink } from './nook-header.component'

/** Shelves a book can be moved to from here; finishing has a page of its own. */
const MOVES = ['want', 'stopped'] as const

/** Moves a book to another shelf, shown at once. */
export const useNookMove = (book: Book) => {
  const { run } = useNookStore()
  const today = useNookToday()
  return (shelf: 'reading' | 'want' | 'stopped') =>
    run((app) => app.moveBook({ bookId: book.id, shelf, today }), {
      show: (data) => ({
        ...data,
        books: data.books.map((each) => (each.id === book.id ? onShelf(each, shelf, today) : each)),
      }),
    })
}

/** The quieter things to do with your own book, in words at the foot of its page. */
export const NookBookTools = ({ book }: { book: Book }) => {
  const router = useRouter()
  const { run } = useNookStore()
  const move = useNookMove(book)
  const [open, setOpen] = useState<'details' | 'lists' | null>(null)
  const close = () => setOpen(null)

  const remove = async () => {
    const removed = await run((app) => app.remove('books', book.id))
    if (!removed) return
    router.replace('/nook')
    toastWithUndo(`Removed ${book.title}`, () => void run((app) => app.restore('books', book.id)))
  }

  return (
    <section aria-label="This book" className="grid grid-cols-2 gap-x-6 border-t pt-3">
      <NookAction onClick={() => setOpen('details')}>Edit details</NookAction>
      <NookLink href={`/nook/books/${book.id}/cover`}>Change cover</NookLink>
      <NookAction onClick={() => setOpen('lists')}>Lists</NookAction>
      {MOVES.filter((shelf) => shelf !== book.shelf && book.shelf !== 'finished').map((shelf) => (
        <NookAction key={shelf} onClick={() => void move(shelf)}>
          {shelf === 'stopped' ? SHELF_LABELS.stopped : 'Back to Want to read'}
        </NookAction>
      ))}
      <NookAction className="text-destructive" onClick={() => void remove()}>
        Remove book
      </NookAction>
      {open === 'details' && <NookBookSheet book={book} isOpen onClose={close} />}
      {open === 'lists' && <NookBookListsSheet book={book} isOpen onClose={close} />}
    </section>
  )
}
