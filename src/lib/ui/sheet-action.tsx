import type { ReactNode } from 'react'

type SheetActionProps = {
  children: ReactNode
  /** What comes below the button at the end of the sheet, such as Delete. */
  after?: ReactNode
}

/**
 * Keeps a sheet's main button in reach while a long form scrolls under it. It goes last in the
 * form, with anything that explains why the button did nothing. `data-over-page` says that it lies
 * on top on purpose.
 */
export const SheetAction = ({ children, after }: SheetActionProps) => (
  <>
    {/* It reaches down through the sheet's own padding, which sticky would stop at, so that nothing
        shows under the button. */}
    <div
      data-over-page
      className="sticky -bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 -mx-4 -mb-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col gap-2 bg-popover px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      {children}
    </div>
    {after && <div className="relative z-20 flex flex-col">{after}</div>}
  </>
)
