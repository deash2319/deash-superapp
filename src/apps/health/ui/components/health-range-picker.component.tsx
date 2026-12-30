'use client'

import { Popover } from 'radix-ui'
import { useState } from 'react'
import { useThemeRoot } from '@/lib/ui/app-theme'
import { Button } from '@/lib/ui/button'
import { shortDay, type DayKey } from '../../domain/health-day.entity'
import type { HealthRange } from '../../domain/health-range.entity'

const CHOICE =
  'h-8 rounded-[10px] px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground'

type HealthRangePickerProps = {
  range: HealthRange
  /** The days the range covers, to show and to start picking from. */
  days: readonly DayKey[]
  today: DayKey
  onChange: (range: HealthRange) => void
}

/** The last 4 or 12 weeks, or picked dates, which round out to full weeks. */
export const HealthRangePicker = ({ range, days, today, onChange }: HealthRangePickerProps) => {
  const themeRoot = useThemeRoot()
  const [isOpen, setIsOpen] = useState(false)
  const from = days[0] ?? today
  const to = days.at(-1) ?? today
  const isPicked = 'from' in range
  return (
    <div
      role="group"
      aria-label="Dates"
      className="flex gap-0.5 rounded-[13px] border bg-card p-[3px]"
    >
      {([4, 12] as const).map((weeks) => (
        <button
          key={weeks}
          type="button"
          aria-pressed={!isPicked && range.weeks === weeks}
          onClick={() => onChange({ weeks })}
          className={CHOICE}
        >
          {weeks} weeks
        </button>
      ))}
      <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
        <Popover.Trigger asChild>
          <button type="button" aria-pressed={isPicked} className={CHOICE}>
            {isPicked ? `${shortDay(from)} – ${shortDay(to)}` : 'Pick dates'}
          </button>
        </Popover.Trigger>
        <Popover.Portal container={themeRoot}>
          <Popover.Content
            align="end"
            sideOffset={10}
            className="z-50 rounded-2xl border bg-popover p-4 text-popover-foreground shadow-lg"
          >
            <form
              aria-label="Pick dates"
              className="flex w-60 flex-col gap-2.5 text-sm"
              onSubmit={(event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)
                const picked = { from: String(form.get('from')), to: String(form.get('to')) }
                if (!picked.from || !picked.to) return
                onChange(picked)
                setIsOpen(false)
              }}
            >
              {(
                [
                  ['from', 'From', from],
                  ['to', 'To', to < today ? to : today],
                ] as const
              ).map(([name, label, start]) => (
                <label key={name} className="flex items-center justify-between gap-3">
                  {label}
                  <input
                    name={name}
                    type="date"
                    required
                    defaultValue={start}
                    max={today}
                    className="h-9 rounded-[10px] border bg-background px-2"
                  />
                </label>
              ))}
              <p className="text-[13px] text-muted-foreground">
                Rounded to full weeks, Monday to Sunday.
              </p>
              <Button type="submit" className="h-9 text-sm">
                Show these dates
              </Button>
            </form>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
