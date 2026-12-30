import type { ComponentProps } from 'react'
import { DesktopPage, DesktopTotals } from '@/lib/ui/desktop-page'

/** A desktop screen's frame (`DesktopPage`), with the planner's own type for the title. */
export const WeddingDesktopPage = (
  props: Omit<ComponentProps<typeof DesktopPage>, 'titleClassName'>,
) => (
  <DesktopPage {...props} titleClassName="wedding-display text-[40px] leading-none font-semibold" />
)

/** Totals beside a desktop title (`DesktopTotals`), in the planner's own type. */
export const WeddingDesktopTotals = (
  props: Omit<ComponentProps<typeof DesktopTotals>, 'valueClassName'>,
) => (
  <DesktopTotals
    {...props}
    valueClassName="wedding-display text-[26px] leading-none font-semibold"
  />
)

/** The table look shared by the desktop lists. */
export const DESKTOP_TABLE = {
  frame: 'overflow-x-auto rounded-[14px] border border-input',
  table: 'w-full text-left text-sm',
  head: 'bg-secondary text-xs text-muted-foreground',
  th: 'px-2 py-2.5 font-semibold first:pl-4 last:pr-4',
  row: 'border-b last:border-0',
  cell: 'px-2 py-1 first:pl-4 last:pr-4',
  rowButton:
    'min-h-11 rounded-md text-left text-[15px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
} as const
