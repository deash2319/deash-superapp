'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { Button } from '@/lib/ui/button'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import { useMinWidth } from '@/lib/ui/use-min-width.hook'

/** The narrowest window Health is drawn for. */
export const HEALTH_MIN_WIDTH = 1024

/**
 * Health is for a laptop (ADR-0021's exception): the phone keeps Macros and Fitness for logging,
 * so a narrow window is shown the way there. Days depend on the person's clock, so nothing below
 * renders on the server.
 */
export const HealthShell = ({ children }: { children: ReactNode }) => {
  const isInBrowser = useIsInBrowser()
  const isWide = useMinWidth(HEALTH_MIN_WIDTH)
  if (!isInBrowser) return <LoadingState />
  if (!isWide) {
    return (
      <main className="mx-auto flex max-w-sm flex-1 flex-col justify-center gap-4 p-6 text-center">
        <h1 className="type-title">Health is for a laptop</h1>
        <p className="text-muted-foreground">
          It needs a wider window. On a phone, log food in Macros and training in Fitness, and look
          back here later.
        </p>
        <Button asChild size="block">
          <Link href="/macros">Open Macros</Link>
        </Button>
        <Button asChild variant="secondary" size="block">
          <Link href="/fitness">Open Fitness</Link>
        </Button>
      </main>
    )
  }
  return (
    <>
      <FeedbackScreenTracker appSlug="health" />
      {children}
    </>
  )
}
