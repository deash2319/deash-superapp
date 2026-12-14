import type { ReactNode } from 'react'

export type SummaryItem = { value: ReactNode; label: string }

/**
 * The sage band at the bottom of a tab with its totals, like "16 At church". It sits just above
 * the tab bar while the list scrolls.
 */
export const WeddingSummaryBand = ({
  label,
  items,
  children,
}: {
  /** What the band sums up, for screen readers. */
  label: string
  items?: SummaryItem[]
  /** Anything else, such as a progress bar. */
  children?: ReactNode
}) => (
  <section
    aria-label={label}
    className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto bg-(--wedding-hero) px-6 py-3.5 text-(--wedding-on-hero)"
  >
    {items && (
      <dl className="flex justify-around text-center">
        {items.map(({ value, label: itemLabel }) => (
          <div key={itemLabel} className="flex flex-col-reverse">
            <dt className="text-xs tracking-[0.08em] uppercase">{itemLabel}</dt>
            <dd className="wedding-display text-[28px] leading-tight font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    )}
    {children}
  </section>
)
