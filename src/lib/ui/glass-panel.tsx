import type { ComponentPropsWithoutRef, ElementType } from 'react'

type GlassPanelProps<Tag extends ElementType> = {
  as?: Tag
  /** It already has an outline and room inside, so the glass fits it exactly. */
  isFramed?: boolean
} & Omit<ComponentPropsWithoutRef<Tag>, 'as' | 'isFramed'>

/**
 * Loose rows and text that have no card of their own. Classic shows nothing; Glass draws a thick
 * sheet behind them, a little outside their edges, so nothing moves (ADR-0026).
 */
export const GlassPanel = <Tag extends ElementType = 'div'>({
  as,
  isFramed = false,
  ...props
}: GlassPanelProps<Tag>) => {
  const Component: ElementType = as ?? 'div'
  return <Component data-glass-panel={isFramed ? 'frame' : 'block'} {...props} />
}
