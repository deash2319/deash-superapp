import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * False on the server and in the first browser render, true after that. For screens that depend on
 * the phone's clock or time zone, which the server can't know.
 */
export const useIsInBrowser = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
