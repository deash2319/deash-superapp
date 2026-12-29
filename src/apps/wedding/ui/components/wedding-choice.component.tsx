import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type WeddingChoiceProps = Omit<ComponentProps<'button'>, 'type'> & {
  pressed: boolean
  /** Brown when pressed, for a No answer; sage otherwise. */
  tone?: 'sage' | 'earth'
  /** Chips size to their words; the others share the row evenly. */
  size?: 'fill' | 'chip'
}

/** A rounded on/off button from the design, for "Coming to", RSVP and dietary needs. */
export const WeddingChoice = ({
  pressed,
  tone = 'sage',
  size = 'fill',
  className,
  ...props
}: WeddingChoiceProps) => (
  <button
    type="button"
    aria-pressed={pressed}
    className={cn(
      'glass-fill h-11 rounded-full border border-primary font-semibold text-primary transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground',
      size === 'fill' ? 'min-w-20 flex-1' : 'px-4 font-medium',
      tone === 'earth' &&
        'aria-pressed:border-(--wedding-earth) aria-pressed:bg-(--wedding-earth) aria-pressed:text-white',
      className,
    )}
    {...props}
  />
)

/** A labelled row of choices. */
export const WeddingChoiceGroup = ({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) => (
  <fieldset className="flex flex-col">
    <legend className="mt-4 mb-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
      {label}
    </legend>
    <div className="flex flex-wrap gap-2">{children}</div>
    {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
  </fieldset>
)
