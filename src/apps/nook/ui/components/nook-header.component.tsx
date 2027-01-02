import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const PRESS =
  'inline-flex min-h-11 items-center rounded-sm font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:opacity-50'

/** An action in words, in the book's colour. */
export const NookAction = ({ className, ...props }: ComponentProps<'button'>) => (
  <button type="button" className={cn(PRESS, className)} {...props} />
)

/** A link in the same words-only style. */
export const NookLink = ({ className, ...props }: ComponentProps<typeof Link>) => (
  <Link className={cn(PRESS, className)} {...props} />
)

const BACK =
  '-ml-3 flex size-11 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-current/50 active:opacity-70'

/** The way back: to another screen, or to the step before on this one. */
export type Back = { label: string } & ({ href: string } | { onBack: () => void })

/** The arrow back to the screen or step above. */
export const NookBack = (back: Back) => {
  const arrow = <ChevronLeftIcon aria-hidden className="size-6" />
  return 'href' in back ? (
    <Link href={back.href} aria-label={back.label} className={BACK}>
      {arrow}
    </Link>
  ) : (
    <button type="button" aria-label={back.label} onClick={back.onBack} className={BACK}>
      {arrow}
    </button>
  )
}

/** A small icon in a header, as a link. */
export const NookIconLink = ({
  label,
  children,
  ...props
}: ComponentProps<typeof Link> & { label: string }) => (
  <Link
    aria-label={label}
    className="flex size-11 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
    {...props}
  >
    {children}
  </Link>
)

export const NOOK_TITLE =
  'font-(family-name:--nook-serif) text-[2.125rem] leading-tight font-medium tracking-tight text-balance'

type NookHeaderProps = {
  title: string
  back?: Back
  /** At the right of the title. */
  actions?: ReactNode
}

/** A page's title, with the way back over it. */
export const NookHeader = ({ title, back, actions }: NookHeaderProps) => (
  <header className="flex flex-col">
    {back && <NookBack {...back} />}
    <div className="flex items-center justify-between gap-3">
      <h1 className={NOOK_TITLE}>{title}</h1>
      {actions && <div className="flex shrink-0 items-center">{actions}</div>}
    </div>
  </header>
)

/** A heading inside a page, with a count or an action at its right. */
export const NookHeading = ({ children, end }: { children: ReactNode; end?: ReactNode }) => (
  <div className="flex min-h-11 items-center justify-between gap-3">
    <h2 className="font-(family-name:--nook-serif) text-xl font-medium">{children}</h2>
    {end !== undefined && <span className="text-sm text-muted-foreground">{end}</span>}
  </div>
)
