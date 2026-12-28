'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { rememberScreen } from './feedback-screen'

/** Mounted once in an app's shell; renders nothing. */
export const FeedbackScreenTracker = ({ appSlug }: { appSlug: string }) => {
  const pathname = usePathname()
  useEffect(() => rememberScreen(appSlug, pathname), [appSlug, pathname])
  return null
}
