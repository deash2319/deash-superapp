import type { ReactNode } from 'react'

/**
 * Keeps a page's main button in reach of a thumb, just above the tab bar, while the page scrolls
 * under it. It goes last on the page. `data-over-page` says that it lies on top on purpose. The
 * page does not show again in the gap down to the bar, except in Glass on a laptop, where the bar
 * floats.
 */
export const MoneyStickyAction = ({ children }: { children: ReactNode }) => (
  <div
    data-over-page
    className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex flex-col after:absolute after:inset-x-0 after:top-1/2 after:-bottom-3 after:-z-10 after:bg-background in-data-[hub-style=glass]:after:bg-popover lg:in-data-[hub-style=glass]:after:hidden"
  >
    {children}
  </div>
)
