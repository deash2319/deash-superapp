'use client'

import { useMinWidth } from './use-min-width.hook'

/** Whether the window is wide enough for the desktop layouts (ADR-0021). */
export const useIsDesktop = () => useMinWidth(1024)
