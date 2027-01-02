'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import type { Book } from '../../domain/nook-book.entity'
import { NookCoverPicker } from '../components/nook-cover-picker.component'
import { NookHeader } from '../components/nook-header.component'
import { NookLook } from '../components/nook-look.component'
import { NookNotHere } from '../components/nook-not-here.component'
import { NookPage } from '../components/nook-page.component'
import { useNookBook } from '../hooks/use-nook-book.hook'
import type { ChosenCover } from '../hooks/use-nook-cover-reader.hook'
import { useNookToday } from '../hooks/use-nook-library.hook'
import { useNookStore } from '../hooks/use-nook-store.hook'

const ChangeCover = ({ book }: { book: Book }) => {
  const router = useRouter()
  const today = useNookToday()
  const { run } = useNookStore()
  const [cover, setCover] = useState<ChosenCover | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isWaiting, setIsWaiting] = useState(true)
  const { title, author, pages, genre, format, tags } = book

  const save = async () => {
    setIsSaving(true)
    const saved = await run(
      (app) =>
        app.saveBook({
          id: book.id,
          draft: { title, author, pages, genre, format, tags },
          cover: cover?.input,
          today,
        }),
      { success: 'Cover changed' },
    )
    setIsSaving(false)
    if (saved) router.replace(`/nook/books/${book.id}`)
  }

  return (
    <NookLook cover={cover?.colours ?? book.cover}>
      <NookPage className="gap-5">
        <NookHeader
          title="Change cover"
          back={{ href: `/nook/books/${book.id}`, label: `Back to ${title}` }}
        />
        <NookCoverPicker
          book={{ title, author, key: null }}
          pages={pages}
          chosen={cover}
          onChoose={setCover}
          onBusy={setIsWaiting}
        />
        <Button
          size="block"
          disabled={isSaving || isWaiting || cover === null}
          onClick={() => void save()}
        >
          Use this cover
        </Button>
      </NookPage>
    </NookLook>
  )
}

/** Another cover for a book already in your library. Its pages and your place stay. */
export const NookChangeCoverScreen = ({ bookId }: { bookId: string }) => {
  const found = useNookBook(bookId)
  return found?.isYours ? <ChangeCover book={found.book} /> : <NookNotHere what="book" />
}
