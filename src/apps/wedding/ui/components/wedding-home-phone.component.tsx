'use client'

import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { formatLongDate, type DateKey } from '../../domain/wedding-day.entity'
import { countdownLabel, daysToGo } from '../../domain/wedding-settings.entity'
import type { WeddingOverview } from '../../server/wedding.container'
import type { WeddingHome } from '../hooks/use-wedding-home.hook'

/** The big number in the header, or words when the day is close, past or not set. */
export const WeddingCountdown = ({ data, today }: { data: WeddingOverview; today: DateKey }) => {
  const days = daysToGo(data.settings, today)
  const { weddingDate } = data.settings
  if (days === null || !weddingDate) {
    return (
      <Link
        href="/wedding/settings"
        className="wedding-display mt-4 inline-block text-[28px] font-medium underline underline-offset-4"
      >
        Set the date
      </Link>
    )
  }
  return (
    <>
      {days >= 1 ? (
        <>
          <p className="wedding-display mt-3.5 mb-0.5 text-[112px] leading-none font-medium">
            {days}
          </p>
          <p className="wedding-display text-[22px] font-medium">
            {days === 1 ? 'day to go' : 'days to go'}
          </p>
        </>
      ) : (
        <p className="wedding-display mt-4 text-[44px] leading-tight font-medium">
          {countdownLabel(days)}
        </p>
      )}
      <p className="mt-2 text-sm text-(--wedding-on-hero-muted)">{formatLongDate(weddingDate)}</p>
    </>
  )
}

/** Home on a phone: the countdown, and a line for each part of the planner. */
export const WeddingHomePhone = ({ home }: { home: WeddingHome }) => {
  const { data, today, sections } = home
  return (
    <main className="flex flex-1 flex-col">
      <header className="relative bg-(--wedding-hero) px-6 pt-[calc(2.75rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-9 text-center text-(--wedding-on-hero)">
        <Link
          href="/wedding/settings"
          aria-label="Settings"
          className="absolute top-[calc(1.25rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] right-3 flex size-11 items-center justify-center rounded-full text-(--wedding-on-hero-muted)"
        >
          <SettingsIcon aria-hidden className="size-5" />
        </Link>
        <h1 className="sr-only">Wedding Planner</h1>
        <p className="text-xs tracking-[0.16em] text-(--wedding-on-hero-muted) uppercase">
          Our wedding
        </p>
        <WeddingCountdown data={data} today={today} />
      </header>
      <nav aria-label="Planner" className="flex flex-col px-6 pt-3">
        {sections.map(({ href, label, line }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-[76px] flex-col justify-center border-b py-2"
          >
            <span className="wedding-display text-[22px] font-semibold">{label}</span>
            <span className="text-[13px] text-muted-foreground">{line}</span>
          </Link>
        ))}
      </nav>
    </main>
  )
}
