import type { ComponentPropsWithoutRef, ElementType } from 'react'
import { cn } from '@/lib/utils'

type CardProps<Tag extends ElementType> = {
  /** The element or component to draw, such as `section`, `li`, `button` or `Link`. */
  as?: Tag
  /** A long list or a table: small text that needs a calmer surface behind it in Glass. */
  isDense?: boolean
} & Omit<ComponentPropsWithoutRef<Tag>, 'as' | 'isDense'>

/**
 * The surface content sits on, in every app. It takes its colours from the app's theme, and
 * `data-surface` is how a style such as Glass (ADR-0026) restyles every card at once, so an app
 * never needs to know which style is on. Spacing and layout belong to the caller.
 */
export const Card = <Tag extends ElementType = 'div'>({
  as,
  isDense = false,
  className,
  ...props
}: CardProps<Tag> & { className?: string }) => {
  const Component: ElementType = as ?? 'div'
  return (
    <Component
      data-surface={isDense ? 'dense' : 'card'}
      className={cn('rounded-lg bg-card text-card-foreground', className)}
      {...props}
    />
  )
}
