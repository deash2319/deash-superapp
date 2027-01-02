import { useEffect, useState } from 'react'
import type { FoundBook } from '../../domain/nook-lookup.entity'
import { attempt, copyFor, useNookStore } from './use-nook-store.hook'

/** Long enough that a word is finished, so the catalogue is asked once and not per letter. */
const PAUSE_MS = 500
const SHORTEST = 3

type Answer = { words: string; books: FoundBook[]; error: string | null }

/** Searches the catalogues as someone types, showing only the answer to what is typed now. */
export const useNookSearch = (typed: string) => {
  const { app } = useNookStore()
  const words = typed.trim()
  const [answer, setAnswer] = useState<Answer | null>(null)

  useEffect(() => {
    if (words.length < SHORTEST) return
    let isCurrent = true
    const timer = setTimeout(() => {
      void attempt(() => app.searchBooks(words)).then((result) => {
        if (!isCurrent) return
        setAnswer(
          result.ok
            ? { words, books: result.value, error: null }
            : { words, books: [], error: copyFor(result.error) },
        )
      })
    }, PAUSE_MS)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [app, words])

  const isSearching = words.length >= SHORTEST && answer?.words !== words
  // The last answer stays while the next one comes, so the list does not blink.
  return {
    isSearching,
    books: words.length >= SHORTEST ? (answer?.books ?? []) : [],
    error: isSearching ? null : (answer?.error ?? null),
    isEmpty: !isSearching && answer?.words === words && !answer.error && answer.books.length === 0,
  }
}
