'use client'

import { CheckIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { shortDay } from '@/lib/hub-widgets/hub-day-label'
import { useHubWidget } from '@/lib/hub-widgets/hub-widget.provider'
import { Input } from '@/lib/ui/input'
import type { CountdownChoice } from '../../domain/calendar-upcoming.entity'

/** With more events than this, a search box is quicker than scrolling. */
const SEARCH_FROM = 8

/** Every event still to come; a tap makes it the one to count down to. */
export const CalendarCountdownPicker = ({ choices }: { choices: readonly CountdownChoice[] }) => {
  const { options, setOptions } = useHubWidget()
  const [search, setSearch] = useState('')
  const searchId = useId()
  const found = choices.filter(({ title }) =>
    title.toLowerCase().includes(search.trim().toLowerCase()),
  )

  if (choices.length === 0) {
    return <p className="type-caption">Nothing to count down to yet. Add the event in Calendar.</p>
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="type-caption">Pick the event to count down to.</p>
      {choices.length > SEARCH_FROM && (
        <>
          <label htmlFor={searchId} className="sr-only">
            Search events
          </label>
          <Input
            id={searchId}
            type="search"
            placeholder="Search events"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </>
      )}
      <ul className="flex flex-col">
        {found.map(({ id, title, day }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={options.eventId === id}
              onClick={() => setOptions({ eventId: id })}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{title}</span>
                <span className="block type-caption">{shortDay(day)}</span>
              </span>
              {options.eventId === id && <CheckIcon aria-hidden className="size-5 shrink-0" />}
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="type-caption">No event matches that.</p>}
    </div>
  )
}
