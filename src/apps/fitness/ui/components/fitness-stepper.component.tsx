'use client'

import { MinusIcon, PlusIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/lib/ui/button'

type StepperProps = {
  label: string
  value: number
  step: number
  min?: number
  max?: number
  unit?: string
  /** Only whole numbers, such as reps. */
  whole?: boolean
  onChange: (value: number) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const tidy = (value: number) => Math.round(value * 100) / 100

/** The number typed so far, with a comma or a point, or null while there is none yet. */
const readTyped = (text: string) => {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) ? value : null
}

/** A number with big minus and plus buttons, easy to hit between sets; it can also be typed. */
export const Stepper = ({
  label,
  value,
  step,
  min = 0,
  max = 999,
  unit,
  whole = false,
  onChange,
}: StepperProps) => {
  const id = useId()
  // What is being typed, kept as typed ("62." on the way to "62.5") until the field is left.
  const [typed, setTyped] = useState<string | null>(null)
  const set = (next: number) => {
    const allowed = clamp(next, min, max)
    onChange(whole ? Math.round(allowed) : tidy(allowed))
  }
  const stepBy = (by: number) => {
    setTyped(null)
    set(value + by)
  }
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label htmlFor={id} className="type-caption">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={`Less ${label.toLowerCase()}`}
          onClick={() => stepBy(-step)}
        >
          <MinusIcon />
        </Button>
        <input
          id={id}
          inputMode="decimal"
          value={typed ?? value}
          onChange={(event) => {
            setTyped(event.target.value)
            const next = readTyped(event.target.value)
            if (next !== null) set(next)
          }}
          onBlur={() => setTyped(null)}
          className="h-11 w-full min-w-0 rounded-md border border-input bg-field text-center text-lg font-bold tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={`More ${label.toLowerCase()}`}
          onClick={() => stepBy(step)}
        >
          <PlusIcon />
        </Button>
      </div>
      {unit && <span className="sr-only">{unit}</span>}
    </div>
  )
}
