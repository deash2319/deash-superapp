'use client'

import { ImageOffIcon, ImagesIcon } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { formatDayTitle, type DateKey } from '../../domain/macros-day.entity'
import { photoEntries, type FoodEntry } from '../../domain/macros-food-entry.entity'
import { MacrosEntrySheet } from '../components/macros-entry-sheet.component'
import { useMacrosToday } from '../hooks/use-macros-now.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'

const kcal = (value: number) => Math.round(value).toLocaleString('en-SG')

/** Photo entries grouped by the day they count towards, newest day first. */
const byDay = (entries: readonly FoodEntry[]) => {
  const days = new Map<DateKey, FoodEntry[]>()
  for (const entry of entries) days.set(entry.eatenOn, [...(days.get(entry.eatenOn) ?? []), entry])
  return [...days.entries()]
}

/**
 * Meal photos as small thumbnails, day by day: a food diary to scroll back through. Tapping one
 * opens the meal to check or fix its numbers, or to log it again today.
 */
export const MacrosPhotosScreen = () => {
  const today = useMacrosToday()
  const { data } = useMacrosStore()
  const [opened, setOpened] = useState<FoodEntry | null>(null)
  const days = byDay(photoEntries(data.entries))

  return (
    <main className="flex flex-1 flex-col gap-5">
      <h1 className="type-title">Photos</h1>
      {days.length === 0 ? (
        <EmptyState
          icon={<ImagesIcon aria-hidden className="size-6 text-muted-foreground" />}
          title="No meal photos yet"
          message="Meals you log with a photo show here, so you can look back or log one again."
        />
      ) : (
        days.map(([dateKey, entries]) => (
          <section
            key={dateKey}
            aria-label={formatDayTitle(dateKey, today)}
            className="flex flex-col gap-2"
          >
            <h2 className="px-1 text-sm font-semibold">{formatDayTitle(dateKey, today)}</h2>
            <ul className="grid grid-cols-3 gap-2">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => setOpened(entry)}
                    aria-label={`${entry.name}, ${kcal(entry.nutrition.calories)} kcal`}
                    className="flex w-full flex-col gap-1 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="flex aspect-square w-full overflow-hidden rounded-lg bg-card">
                      {entry.photoUrl ? (
                        // Signed Supabase addresses, already small thumbnails; next/image would add
                        // nothing but a host to set up.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.photoUrl}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <ImageOffIcon aria-hidden className="m-auto size-6 text-muted-foreground" />
                      )}
                    </span>
                    <span className="truncate px-0.5 text-xs">
                      <span className="font-semibold tabular-nums">
                        {kcal(entry.nutrition.calories)}
                      </span>{' '}
                      <span className="text-muted-foreground">{entry.name}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <MacrosEntrySheet entry={opened} onClose={() => setOpened(null)} />
    </main>
  )
}
