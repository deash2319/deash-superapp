'use client'

import { LAPTOP_LAYOUTS, type LaptopLayout } from '../../domain/calendar.constants'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { GlassPanel } from '@/lib/ui/glass-panel'

const COPY: Record<LaptopLayout, { label: string; hint: string }> = {
  wide: { label: 'Wide', hint: 'List, Week and Month across the whole window' },
  phone: { label: 'Phone view', hint: 'The same screens as on your phone, in the middle' },
}

/** Each person's own choice of what a laptop shows. Their phone stays as it is. */
export const CalendarLaptopLayout = () => {
  const { data, dispatch } = useCalendarStore()
  return (
    <GlassPanel
      as="section"
      isFramed
      aria-labelledby="laptop-layout-heading"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id="laptop-layout-heading" className="type-heading">
        Calendar on a laptop
      </h2>
      <div role="radiogroup" aria-labelledby="laptop-layout-heading" className="flex flex-col">
        {LAPTOP_LAYOUTS.map((layout) => (
          <label key={layout} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
            <input
              type="radio"
              name="laptop-layout"
              value={layout}
              checked={data.viewSettings.laptopLayout === layout}
              onChange={() =>
                dispatch({ type: 'saveViewSettings', change: { laptopLayout: layout } })
              }
              className="size-5 accent-(--foreground)"
            />
            <span>
              <span className="block font-medium">{COPY[layout].label}</span>
              <span className="type-caption">{COPY[layout].hint}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="type-caption">Only for you. Your phone stays as it is.</p>
    </GlassPanel>
  )
}
