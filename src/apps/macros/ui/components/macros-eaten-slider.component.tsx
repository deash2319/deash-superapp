'use client'

import { useId } from 'react'
import { EATEN_PERCENT } from '../../domain/macros.constants'
import { eatenLabel } from '../../domain/macros-meal-estimate.entity'

type EatenSliderProps = { value: number; onChange: (value: number) => void }

/**
 * How much of the food was eaten, from 5% to all of it. It starts at all of it, so most meals
 * need no touch; drag it down only when food was left on the plate.
 */
export const MacrosEatenSlider = ({ value, onChange }: EatenSliderProps) => {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          How much did you eat?
        </label>
        <output htmlFor={id} className="text-sm font-semibold tabular-nums">
          {eatenLabel(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={EATEN_PERCENT.min}
        max={EATEN_PERCENT.max}
        step={EATEN_PERCENT.step}
        value={value}
        aria-valuetext={eatenLabel(value)}
        onChange={(change) => onChange(Number(change.target.value))}
        // A tall track gives a thumb that is easy to catch one-handed (44 px target).
        className="h-11 w-full cursor-pointer accent-primary"
      />
    </div>
  )
}
