import type { Book } from '../../domain/nook-book.entity'
import type { FoundCover } from '../../domain/nook-lookup.entity'
import { useNookCoverReader } from './use-nook-cover-reader.hook'
import { useNookLibrary } from './use-nook-library.hook'
import { attempt, useNookStore, type BookToFind } from './use-nook-store.hook'

/**
 * For a book added before its cover had arrived: saving never waits for something to load, so the
 * book goes in first and its cover follows. It carries on after the screen is left, because the
 * store outlives it. Without a cover in the end, the book simply keeps its plain one.
 */
export const useNookLateCover = () => {
  const { app, run } = useNookStore()
  const { fromCatalogue } = useNookCoverReader()
  const { today } = useNookLibrary()
  return async (book: Book, toFind: BookToFind, picked: FoundCover | null) => {
    const first = async () => {
      const found = await attempt(() => app.findCovers(toFind))
      return found.ok ? found.value[0] : undefined
    }
    const cover = picked ?? (await first())
    const chosen = cover && (await fromCatalogue(cover))
    if (!chosen) return
    const { id, title, author, genre, format, tags } = book
    const pages = book.pages ?? cover.pages
    await run((now) =>
      now.saveBook({
        id,
        draft: { title, author, pages, genre, format, tags },
        cover: chosen.input,
        today,
      }),
    )
  }
}
