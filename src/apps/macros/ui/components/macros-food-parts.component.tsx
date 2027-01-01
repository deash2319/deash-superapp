'use client'

import { ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { foodKindColor, FOOD_KIND_LABELS } from '@/lib/food/food-look'
import { cn } from '@/lib/utils'
import { FOOD_KINDS, type FoodKind } from '../../domain/macros.constants'
import type { FoodPart } from '../../domain/macros-food-part.entity'

const Dot = ({ kind }: { kind: FoodKind }) => (
  <span
    aria-hidden
    className="size-3.5 shrink-0 rounded-full border border-border"
    style={{ background: foodKindColor(kind) }}
  />
)

const amountText = ({ grams, servedIn }: FoodPart, factor: number) => {
  const unit = servedIn === 'cup' ? 'ml' : 'g'
  const weight = grams ? `about ${Math.round(grams * factor)} ${unit}` : ''
  return [weight, servedIn === 'cup' ? 'drink' : ''].filter(Boolean).join(', ')
}

type FoodPartsProps = {
  parts: readonly FoodPart[]
  onChange: (parts: FoodPart[]) => void
  /** Share of the portion eaten, 0 to 1, so weights and calories follow the slider. */
  factor?: number
}

/**
 * What a meal was made of: a coloured dot for each part's kind of food. Tapping a part opens its
 * kind and whether it is a drink, for when the AI got it wrong. Nothing here has to be touched.
 */
export const MacrosFoodParts = ({ parts, onChange, factor = 1 }: FoodPartsProps) => {
  const id = useId()
  const [open, setOpen] = useState<number | null>(null)
  if (parts.length === 0) return null
  const change = (index: number, patch: Partial<FoodPart>) =>
    onChange(parts.map((part, at) => (at === index ? { ...part, ...patch } : part)))

  return (
    <ul aria-label="What it was made of" className="flex flex-col">
      {parts.map((part, index) => (
        <li key={`${part.name}-${index}`} className="border-t first:border-t-0">
          <button
            type="button"
            aria-expanded={open === index}
            aria-controls={`${id}-${index}`}
            onClick={() => setOpen(open === index ? null : index)}
            className="flex min-h-11 w-full items-center gap-3 py-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Dot kind={part.kind} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{part.name}</span>
              <span className="type-caption block">
                {[amountText(part, factor), FOOD_KIND_LABELS[part.kind]]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            {part.calories !== null && (
              <span className="text-sm tabular-nums">
                {Math.round(part.calories * factor).toLocaleString('en-SG')}
                <span className="sr-only"> kcal</span>
              </span>
            )}
            <ChevronDownIcon
              aria-hidden
              className={cn(
                'size-4 shrink-0 text-muted-foreground',
                open === index && 'rotate-180',
              )}
            />
          </button>
          {open === index && (
            <div id={`${id}-${index}`} className="flex flex-col gap-2 pb-3">
              <div
                role="radiogroup"
                aria-label={`Kind of food: ${part.name}`}
                className="flex flex-wrap gap-1.5"
              >
                {FOOD_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="radio"
                    aria-checked={part.kind === kind}
                    onClick={() => change(index, { kind })}
                    className="flex min-h-10 items-center gap-2 rounded-full border bg-card px-3 text-sm aria-checked:border-foreground aria-checked:font-semibold"
                  >
                    <Dot kind={kind} />
                    {FOOD_KIND_LABELS[kind]}
                  </button>
                ))}
              </div>
              <DrinkSwitch
                servedIn={part.servedIn}
                onChange={(servedIn) => change(index, { servedIn })}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

type DrinkSwitchProps = {
  servedIn: FoodPart['servedIn']
  onChange: (servedIn: FoodPart['servedIn']) => void
}

/** Food or a drink: all a drawing needs to know about how something was served. */
const DrinkSwitch = ({ servedIn, onChange }: DrinkSwitchProps) => (
  <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
    This is a drink
    <span className="relative inline-flex">
      <input
        type="checkbox"
        role="switch"
        checked={servedIn === 'cup'}
        onChange={(event) => onChange(event.target.checked ? 'cup' : 'plate')}
        className="peer h-7 w-12 appearance-none rounded-full bg-input outline-none checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-1 left-1 size-5 rounded-full bg-card shadow-sm transition-[translate] duration-(--motion-fast) ease-standard peer-checked:translate-x-5"
      />
    </span>
  </label>
)

type FoodKindsProps = { parts: readonly FoodPart[]; onChange: (parts: FoodPart[]) => void }

/**
 * For a food typed in by hand: which kinds were in it, in equal shares, since nothing was
 * measured. Optional; left alone, the meal is drawn with a question mark.
 */
export const MacrosFoodKinds = ({ parts, onChange }: FoodKindsProps) => {
  const servedIn = parts[0]?.servedIn ?? 'plate'
  const has = (kind: FoodKind) => parts.some((part) => part.kind === kind)
  const toggle = (kind: FoodKind) =>
    onChange(
      has(kind)
        ? parts.filter((part) => part.kind !== kind)
        : [...parts, { name: FOOD_KIND_LABELS[kind], kind, servedIn, grams: null, calories: null }],
    )
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">
        What was in it? <span className="font-normal text-muted-foreground">(optional)</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {FOOD_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={has(kind)}
            onClick={() => toggle(kind)}
            className="flex min-h-10 items-center gap-2 rounded-full border bg-card px-3 text-sm aria-pressed:border-foreground aria-pressed:font-semibold"
          >
            <Dot kind={kind} />
            {FOOD_KIND_LABELS[kind]}
          </button>
        ))}
      </div>
      {parts.length > 0 && (
        <DrinkSwitch
          servedIn={servedIn}
          onChange={(next) => onChange(parts.map((part) => ({ ...part, servedIn: next })))}
        />
      )}
    </fieldset>
  )
}

/** True when the parts came from picking kinds, so the kinds are offered again, not the list. */
export const arePickedKinds = (parts: readonly FoodPart[]) =>
  parts.every((part) => part.grams === null && part.name === FOOD_KIND_LABELS[part.kind])
