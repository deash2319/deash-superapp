import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { WeddingError } from '../../domain/wedding.constants'
import type { DateKey } from '../../domain/wedding-day.entity'
import type {
  WeddingContainer,
  WeddingMockStart,
  WeddingOverview,
} from '../../server/wedding.container'

/**
 * What the screens can ask for. On sample data it is the use cases run in the browser; once the
 * app is connected it is the server actions. Reading can fail there, so it returns a Result.
 */
export type WeddingClient = Omit<WeddingContainer, 'getOverview'> & {
  getOverview: () => Promise<Result<WeddingOverview, WeddingError>>
}

/** Runs one use case, tells the person how it went and refreshes the data; true when it worked. */
export type WeddingRun = <T>(
  action: (app: WeddingClient) => Promise<Result<T, WeddingError>>,
  success?: string,
) => Promise<boolean>

type WeddingStore = {
  data: WeddingOverview
  /** Today on the phone, as `YYYY-MM-DD`, for countdowns and due dates. */
  today: DateKey
  run: WeddingRun
  /** Sample data only: starts again from the sample or from nothing. Null on the database. */
  restart: ((start: WeddingMockStart) => void) | null
}

export const WeddingStoreContext = createContext<WeddingStore | null>(null)

/** The data every screen shows, and the way to change it. Only holds state for the screens. */
export const useWeddingStore = () => {
  const store = useContext(WeddingStoreContext)
  if (!store) throw new Error('useWeddingStore needs <WeddingStore> around it')
  return store
}

/** What each expected failure means, in words for the person. */
export const WEDDING_ERROR_COPY: Record<WeddingError, string> = {
  'invalid-input': 'Something in that does not look right.',
  'not-found': 'That is gone already. Try again.',
  'table-full': 'That table is full. Add a seat or pick another table.',
  'not-at-dinner': 'Only guests coming to dinner can get a seat.',
  'name-taken': 'There is already a group with that name.',
  'signed-out': 'Sign in again to keep planning.',
  'no-household': 'Your account is not in a household yet, so nothing can be saved.',
}

/** What the person sees when the server could not be reached or the database failed. */
export const WEDDING_UNEXPECTED_COPY =
  'That did not go through. Check your connection and try again.'
