'use client'

import { createContext, useContext } from 'react'
import type { WidgetOptions } from './hub-widget.entity'

export type HubWidgetState = {
  /** What this widget was told to remember, on this person's laptop or phone. */
  options: WidgetOptions
  /** Changes some of them; shown at once, then saved with the page's arrangement. */
  setOptions: (change: WidgetOptions) => void
  /** Opens the widget's own settings; does nothing for a widget without any. */
  openSettings: () => void
}

const Context = createContext<HubWidgetState>({
  options: {},
  setOptions: () => {},
  openSettings: () => {},
})

export const HubWidgetProvider = Context.Provider

/** The state of the widget this component is part of. */
export const useHubWidget = () => useContext(Context)
