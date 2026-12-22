import { cn } from '@/lib/utils'
import { DINNER_PLANS, type DinnerPlan } from '../../domain/wedding.constants'

/** Short words that fit three to a row on a phone. */
export const PLAN_SHORT_LABELS: Record<DinnerPlan, string> = {
  in: 'Dinner',
  // The dinner maybe is the Waitlist, so it isn't mistaken for a guest's own "Maybe" (ADR-0020).
  maybe: 'Waitlist',
  out: 'Church',
}

const PRESSED: Record<DinnerPlan, string> = {
  in: 'aria-pressed:bg-primary aria-pressed:text-primary-foreground',
  maybe: 'aria-pressed:bg-(--wedding-due) aria-pressed:text-white',
  out: 'aria-pressed:bg-muted-foreground aria-pressed:text-background',
}

type WeddingPlanSwitchProps = {
  /** Who it's for, so each switch has its own name for screen readers. */
  label: string
  plan: DinnerPlan
  onChange: (plan: DinnerPlan) => void
  disabled?: boolean
}

/** Dinner, Waitlist or Church (only): one tap moves a person between them. */
export const WeddingPlanSwitch = ({ label, plan, onChange, disabled }: WeddingPlanSwitchProps) => (
  <div
    role="group"
    aria-label={`Dinner plan for ${label}`}
    className="flex shrink-0 overflow-hidden rounded-full border border-input"
  >
    {DINNER_PLANS.map((option) => (
      <button
        key={option}
        type="button"
        aria-pressed={plan === option}
        disabled={disabled}
        onClick={() => plan !== option && onChange(option)}
        className={cn(
          'h-11 w-[58px] text-xs font-semibold text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
          PRESSED[option],
        )}
      >
        {PLAN_SHORT_LABELS[option]}
      </button>
    ))}
  </div>
)
