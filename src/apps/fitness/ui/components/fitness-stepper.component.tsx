'use client'

import { MinusIcon, PlusIcon } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/lib/ui/button'

type StepperProps = {
  label: string
  value: number
  step: number
  min?: number
  max?: number
  unit?: string
  onChange: (value: number) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const tidy = (value: number) => Math.round(value * 100) / 100

/** A number with big minus and plus buttons, easy to hit between sets; it can also be typed. */
export const Stepper = ({
  label,
  value,
  step,
  min = 0,
  max = 999,
  unit,
  onChange,
}: StepperProps) => {
  const id = useId()
  const set = (next: number) => onChange(tidy(clamp(next, min, max)))
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label htmlFor={id} className="type-caption">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Less ${label.toLowerCase()}`}
          onClick={() => set(value - step)}
        >
          <MinusIcon />
        </Button>
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) set(next)
          }}
          className="h-11 w-full min-w-0 rounded-md border border-input bg-background text-center text-lg font-bold tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button
          variant="secondary"
          size="icon"
          aria-label={`More ${label.toLowerCase()}`}
          onClick={() => set(value + step)}
        >
          <PlusIcon />
        </Button>
      </div>
      {unit && <span className="sr-only">{unit}</span>}
    </div>
  )
}
