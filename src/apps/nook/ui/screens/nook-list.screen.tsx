'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { NookBookList } from '../components/nook-book-list.component'
import { NookAction } from '../components/nook-header.component'
import { listColour, NookListSheet } from '../components/nook-list-sheet.component'
import { NookNotHere } from '../components/nook-not-here.component'
import { NookPage } from '../components/nook-page.component'
import { useNookLibrary } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'

/** One list of your own making, or the other person's. */
export const NookListScreen = ({ listId }: { listId: string }) => {
  const router = useRouter()
  const { data, run } = useNookStore()
  const found = data.lists.find((each) => each.id === listId)
  const library = useNookLibrary(found?.ownerId)
  const [isEditing, setIsEditing] = useState(false)
  const list = library.lists.find((each) => each.id === listId)
  if (!list) return <NookNotHere what="list" />

  const remove = async () => {
    const removed = await run((app) => app.remove('lists', list.id))
    if (!removed) return
    router.replace('/nook')
    toastWithUndo(`Deleted ${list.name}`, () => void run((app) => app.restore('lists', list.id)))
  }

  return (
    <NookPage className="gap-2">
      <NookBookList
        title={list.name}
        back={
          library.isYours
            ? { href: '/nook', label: 'Back to Library' }
            : { href: '/nook/theirs', label: 'Back to their books' }
        }
        books={list.books}
        reviews={library.reviews}
        today={library.today}
        showShelf
        empty="Nothing on this list yet. Open a book and press Lists to add it."
      >
        <span aria-hidden className="h-1.5 w-16" style={{ background: listColour(list.colour) }} />
      </NookBookList>
      {library.isYours && (
        <div className="flex gap-7 border-t pt-3">
          <NookAction onClick={() => setIsEditing(true)}>Edit list</NookAction>
          <NookAction className="text-destructive" onClick={() => void remove()}>
            Delete list
          </NookAction>
        </div>
      )}
      {isEditing && <NookListSheet list={list} isOpen onClose={() => setIsEditing(false)} />}
    </NookPage>
  )
}
