import type { ReactNode } from 'react'

type WeddingPageHeaderProps = {
  /** The small line above the title, like "Our wedding" or "Dinner". */
  kicker: string
  title: string
  /** A button on the right, such as "+ Add guest". */
  action?: ReactNode
}

/** The top of each tab: a small label over a serif title, with an optional action. */
export const WeddingPageHeader = ({ kicker, title, action }: WeddingPageHeaderProps) => (
  <header className="flex items-end justify-between gap-3 px-6 pt-[calc(1.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-3">
    <div className="min-w-0">
      <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">{kicker}</p>
      <h1 className="wedding-display text-4xl leading-tight font-semibold">{title}</h1>
    </div>
    {action}
  </header>
)
