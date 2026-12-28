import { MinusIcon, PlusIcon } from 'lucide-react'

type StepperProps = {
  /** Names the number for screen readers, like "Seats at this table". */
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

/** − 6 + from the design, for a number of seats. */
export const WeddingStepper = ({ label, value, min, max, onChange }: StepperProps) => (
  <div role="group" aria-label={label} className="flex items-center gap-3.5">
    <button
      type="button"
      aria-label="Fewer seats"
      disabled={value <= min}
      onClick={() => onChange(value - 1)}
      className="grid size-12 place-items-center rounded-full border border-primary text-primary disabled:opacity-40"
    >
      <MinusIcon aria-hidden className="size-5" />
    </button>
    <output
      aria-live="polite"
      className="wedding-display min-w-9 text-center text-4xl font-semibold"
    >
      {value}
    </output>
    <button
      type="button"
      aria-label="More seats"
      disabled={value >= max}
      onClick={() => onChange(value + 1)}
      className="grid size-12 place-items-center rounded-full border border-primary text-primary disabled:opacity-40"
    >
      <PlusIcon aria-hidden className="size-5" />
    </button>
  </div>
)
