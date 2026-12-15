'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { HubContext } from './hub-context.entity'

const Context = createContext<HubContext | null>(null)

/** Hands the request's hub context (members, names, colours, theme choices) to the screens inside. */
export const HubContextProvider = ({
  value,
  children,
}: {
  value: HubContext | null
  children: ReactNode
}) => <Context.Provider value={value}>{children}</Context.Provider>

/** The hub context read on the server for this page, or null when there was none. */
export const useHubContext = () => useContext(Context)
