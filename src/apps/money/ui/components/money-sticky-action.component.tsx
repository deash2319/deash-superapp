import type { ReactNode } from 'react'

/**
 * Keeps a page's main button in reach of a thumb, just above the tab bar, while the page scrolls
 * under it. It goes last on the page. `data-over-page` says that it lies on top on purpose.
 */
export const MoneyStickyAction = ({ children }: { children: ReactNode }) => (
  <div
    data-over-page
    className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex flex-col"
  >
    {children}
  </div>
)
