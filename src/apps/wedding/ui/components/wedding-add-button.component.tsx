import Link from 'next/link'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const CLASS =
  'glass-fill inline-flex h-11 shrink-0 items-center rounded-full border border-primary px-4.5 text-sm font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** The outlined "+ Add …" pill at the top right of a tab, as a link to a form. */
export const WeddingAddLink = ({ className, ...props }: ComponentProps<typeof Link>) => (
  <Link className={cn(CLASS, className)} {...props} />
)

/** The same pill, as a button that opens something on the page. */
export const WeddingAddButton = ({ className, ...props }: ComponentProps<'button'>) => (
  <button type="button" className={cn(CLASS, className)} {...props} />
)
