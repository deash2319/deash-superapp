'use client'

import Link from 'next/link'
import { Card } from '@/lib/ui/card'
import type { WeddingHome } from '../hooks/use-wedding-home.hook'
import { WeddingCountdown } from './wedding-home-phone.component'

/**
 * Home on a laptop (ADR-0021): the countdown across the top, then a card for each part of the
 * planner with the phone's lines. Settings is in the sidebar, so there is no gear; "Set the date"
 * stays when there is no date.
 */
export const WeddingHomeDesktop = ({ home }: { home: WeddingHome }) => {
  const { data, today, sections } = home
  return (
    <main
      data-desktop
      className="flex flex-1 flex-col gap-6 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8"
    >
      <Card
        as="header"
        className="rounded-[22px] bg-(--wedding-hero) px-8 pt-6 pb-8 text-center text-(--wedding-on-hero)"
      >
        <h1 className="sr-only">Wedding Planner</h1>
        <p className="text-xs tracking-[0.16em] text-(--wedding-on-hero-muted) uppercase">
          Our wedding
        </p>
        <WeddingCountdown data={data} today={today} />
      </Card>
      <nav
        aria-label="Planner"
        className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4"
      >
        {sections.map(({ href, label, line }) => (
          <Card
            as={Link}
            key={href}
            href={href}
            className="flex min-h-32 flex-col gap-2 rounded-[18px] border border-input p-5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="wedding-display text-[26px] leading-tight font-semibold">{label}</span>
            <span className="text-sm text-muted-foreground">{line}</span>
          </Card>
        ))}
      </nav>
    </main>
  )
}
