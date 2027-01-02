import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { NookError } from '../../domain/nook.constants'
import type { FoundBook, FoundCover } from '../../domain/nook-lookup.entity'
import type { NookContainer, NookMockStart, NookOverview } from '../../server/nook.container'

/** A picture ready for a canvas. */
export type Picture = { mimeType: string; base64: string }

/** What is asked of the catalogues about one book. */
export type BookToFind = Pick<FoundBook, 'title' | 'author' | 'key'>

/**
 * What the screens can ask for. On the database it is the server actions; on sample data the same
 * use cases run in the browser. Reading can fail on the database, so it returns a Result here.
 */
export type NookClient = Omit<NookContainer, 'getOverview'> & {
  getOverview: () => Promise<Result<NookOverview, NookError>>
  searchBooks: (words: string) => Promise<Result<FoundBook[], NookError>>
  findCovers: (book: BookToFind) => Promise<Result<FoundCover[], NookError>>
  /** A catalogue's cover as bytes: a browser may show another site's picture, not look inside it. */
  loadCover: (url: string) => Promise<Result<Picture, NookError>>
}

type RunOptions = {
  /** What the change looks like, shown at once; a failed save puts it back. */
  show?: (data: NookOverview) => NookOverview
  success?: string
}

/** Runs one use case and keeps the screen right. Gives its answer, or null when it failed. */
export type NookRun = <T>(
  action: (app: NookClient) => Promise<Result<T, NookError>>,
  options?: RunOptions,
) => Promise<{ value: T } | null>

export type NookStoreValue = {
  data: NookOverview
  run: NookRun
  /** For lookups, which change nothing and say what went wrong on their own screen. */
  app: NookClient
  /** Sample data only: starts again from the sample or from nothing. Null on the database. */
  restart: ((start: NookMockStart) => void) | null
}

export const NookStoreContext = createContext<NookStoreValue | null>(null)

/** Both libraries, and the way to change yours. */
export const useNookStore = () => {
  const store = useContext(NookStoreContext)
  if (!store) throw new Error('useNookStore needs <NookStore> around it')
  return store
}

/** What each expected failure means, in words for the person. */
export const NOOK_ERROR_COPY: Record<NookError, string> = {
  'invalid-input': 'Something there does not look right. Check it and try again.',
  'not-found': 'That is gone. It may have been removed on another device.',
  'not-yours': 'You can look at this library, but not change it.',
  'already-yours': 'That book is already in your library.',
  'lookup-failed': 'The book search is not answering. Try again in a minute, or type the book in.',
  'signed-out': 'Sign in again to keep reading.',
  'no-household': 'Your account is not in a household yet, so nothing can be saved.',
}

/** When the server could not be reached or the database failed. */
export const NOOK_UNEXPECTED_COPY = 'That did not go through. Check your connection and try again.'

export const copyFor = (error: NookError | 'unexpected') =>
  error === 'unexpected' ? NOOK_UNEXPECTED_COPY : NOOK_ERROR_COPY[error]

/** A dropped connection or a database error rejects instead of returning a Result. */
export const attempt = async <T>(
  call: () => Promise<Result<T, NookError>>,
): Promise<Result<T, NookError | 'unexpected'>> => {
  try {
    return await call()
  } catch (error) {
    console.error('nook request failed', error)
    return { ok: false, error: 'unexpected' }
  }
}
