'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { BesideThemePill } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import { useMinWidth } from '@/lib/ui/use-min-width.hook'
import { HealthFeedback, type HealthPage } from './health-feedback.component'

/** The narrowest window Health is drawn for. */
export const HEALTH_MIN_WIDTH = 1024

type HealthShellProps = {
  /** Health's pages, so a Feedback note can say which one it is about. */
  pages: readonly HealthPage[]
  children: ReactNode
}

/**
 * Health is for a laptop (ADR-0021's exception): the phone keeps Macros and Fitness for logging,
 * so a narrow window is shown the way there. Days depend on the person's clock, so nothing below
 * renders on the server. Every page has Feedback beside its sun and moon pill.
 */
export const HealthShell = ({ pages, children }: HealthShellProps) => {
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
      <BesideThemePill control={<HealthFeedback pages={pages} />}>{children}</BesideThemePill>
    </>
  )
}
