import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { ShownStill } from '../../domain/pins-still.entity'
import type { PinsError } from '../../domain/pins.constants'
import type { PinsContainer, PinsMockStart, PinsOverview } from '../../server/pins.container'

/**
 * What the screens can ask for. On the database it is the server actions; on sample data the same
 * use cases run in the browser. Reading can fail on the database, so it returns a Result here.
 */
export type PinsClient = Omit<
  PinsContainer,
  'getOverview' | 'getStills' | 'savePlaceDraft' | 'addStill'
> & {
  getOverview: () => Promise<Result<PinsOverview, PinsError>>
  getStills: (placeId: string) => Promise<Result<ShownStill[], PinsError>>
}

type RunOptions = {
  /** What the change looks like, shown at once; a failed save puts it back. */
  show?: (data: PinsOverview) => PinsOverview
}

/** Runs one use case and keeps the screen right. Gives its answer, or null when it failed. */
export type PinsRun = <T>(
  action: (app: PinsClient) => Promise<Result<T, PinsError>>,
  options?: RunOptions,
) => Promise<{ value: T } | null>

export type PinsStoreValue = {
  data: PinsOverview
  run: PinsRun
  /** For reads that change nothing and say what went wrong on their own screen. */
  app: PinsClient
  /** Sample data only: starts again from the sample or from nothing. Null on the database. */
  restart: ((start: PinsMockStart) => void) | null
}

export const PinsStoreContext = createContext<PinsStoreValue | null>(null)

/** All of Places, and the way to change it. */
export const usePinsStore = () => {
  const store = useContext(PinsStoreContext)
  if (!store) throw new Error('usePinsStore needs <PinsStore> around it')
  return store
}

/** What each expected failure means, in words for the person. */
export const PINS_ERROR_COPY: Record<PinsError, string> = {
  'invalid-input': 'Something there does not look right. Check it and try again.',
  'not-found': 'That is gone. It may have been removed on another phone.',
  'changed-meanwhile': 'It was changed on another phone just now. Here is the latest.',
  'signed-out': 'Sign in again to see your places.',
  'no-household': 'Your account is not in a household yet, so nothing can be saved.',
  failed: 'That did not go through. Try again in a minute.',
}

/** When the server could not be reached or the database failed. */
export const PINS_UNEXPECTED_COPY = 'That did not go through. Check your connection and try again.'

export const copyFor = (error: PinsError | 'unexpected') =>
  error === 'unexpected' ? PINS_UNEXPECTED_COPY : PINS_ERROR_COPY[error]

/** A dropped connection or a database error rejects instead of returning a Result. */
export const attempt = async <T>(
  call: () => Promise<Result<T, PinsError>>,
): Promise<Result<T, PinsError | 'unexpected'>> => {
  try {
    return await call()
  } catch (error) {
    console.error('pins request failed', error)
    return { ok: false, error: 'unexpected' }
  }
}
