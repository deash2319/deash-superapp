'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { SINGAPORE_AREAS } from '../../domain/pins-area.entity'
import { hasAreaList, type FormProblem } from '../../domain/pins-place-form.entity'
import type { Place } from '../../domain/pins-place.entity'
import {
  ALL_KINDS,
  KIND_LABELS,
  WEEKDAY_LABELS,
  WEEKDAYS,
  type Kind,
  type UnsureField,
} from '../../domain/pins.constants'
import type { PinsPlaceFormState } from '../hooks/use-pins-place-form.hook'

const PROBLEM_COPY: Record<FormProblem, string> = {
  name: 'Give it a name.',
  summary: 'Say in a line why to go.',
  city: 'Say which city it is in.',
  price: 'Write a price such as 12, or 12 to 18.',
  hours: 'Write hours such as 8am–2:30pm, or Closed.',
  other: 'Something is too long. Shorten it and save again.',
}

const fieldClass =
  'w-full min-w-0 rounded-none border-0 bg-transparent px-0 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:underline focus-visible:decoration-1 focus-visible:underline-offset-4'

const TextField = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(fieldClass, 'h-11', className)} {...props} />
)

type RowProps = { label: string; isUnsure?: boolean; children: (id: string) => ReactNode }

/** One thing to check: orange while it is Claude's guess. */
const Row = ({ label, isUnsure = false, children }: RowProps) => {
  const id = useId()
  return (
    <div
      className={cn(
        'grid grid-cols-[5.5rem_1fr] items-baseline gap-3 border-b',
        isUnsure && 'text-(--pins-unsure)',
      )}
    >
      <label htmlFor={id} className={cn('text-[15px]', !isUnsure && 'text-muted-foreground')}>
        {label}
      </label>
      {children(id)}
    </div>
  )
}

type PinsPlaceFormProps = { place: Place; state: PinsPlaceFormState }

/** Everything about a place that can be corrected, as plain lines to type on. */
export const PinsPlaceForm = ({ place, state }: PinsPlaceFormProps) => {
  const { form, set, problems } = state
  const isUnsure = (field: UnsureField) => place.unsure.includes(field)
  return (
    <div className="flex flex-col">
      <Row label="Name" isUnsure={isUnsure('name')}>
        {(id) => (
          <TextField id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        )}
      </Row>
      <Row label="Price" isUnsure={isUnsure('price')}>
        {(id) => (
          <span className="flex items-baseline gap-2">
            <TextField
              id={id}
              inputMode="decimal"
              className="w-14"
              placeholder="From"
              value={form.priceLow}
              onChange={(e) => set({ priceLow: e.target.value })}
            />
            <span aria-hidden>–</span>
            <TextField
              aria-label="Price, to"
              inputMode="decimal"
              className="w-14"
              placeholder="To"
              value={form.priceHigh}
              onChange={(e) => set({ priceHigh: e.target.value })}
            />
            <span className="text-sm text-muted-foreground">{`${form.currency} a person`}</span>
          </span>
        )}
      </Row>
      <Row label="Area" isUnsure={isUnsure('area')}>
        {(id) =>
          hasAreaList(place.country) ? (
            <select
              id={id}
              className={cn(fieldClass, 'h-11')}
              value={form.area}
              onChange={(e) => set({ area: e.target.value })}
            >
              <option value="">Not known</option>
              {SINGAPORE_AREAS.map((area) => (
                <option key={area}>{area}</option>
              ))}
            </select>
          ) : (
            <TextField id={id} value={form.area} onChange={(e) => set({ area: e.target.value })} />
          )
        }
      </Row>
      {!hasAreaList(place.country) && (
        <Row label="City" isUnsure={isUnsure('city')}>
          {(id) => (
            <TextField id={id} value={form.city} onChange={(e) => set({ city: e.target.value })} />
          )}
        </Row>
      )}
      <Row label="Address" isUnsure={isUnsure('address')}>
        {(id) => (
          <TextField
            id={id}
            value={form.address}
            onChange={(e) => set({ address: e.target.value })}
          />
        )}
      </Row>
      <Row label="Postal code" isUnsure={isUnsure('address')}>
        {(id) => (
          <TextField
            id={id}
            inputMode={hasAreaList(place.country) ? 'numeric' : 'text'}
            value={form.postalCode}
            onChange={(e) => set({ postalCode: e.target.value })}
          />
        )}
      </Row>
      <Row label="Type" isUnsure={isUnsure('kind')}>
        {(id) => (
          <select
            id={id}
            className={cn(fieldClass, 'h-11')}
            value={form.kind}
            onChange={(e) => set({ kind: e.target.value as Kind })}
          >
            {ALL_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        )}
      </Row>
      <Row label="Cuisine" isUnsure={isUnsure('cuisines')}>
        {(id) => (
          <TextField
            id={id}
            placeholder="Coffee, Brunch"
            value={form.cuisines}
            onChange={(e) => set({ cuisines: e.target.value })}
          />
        )}
      </Row>
      <div
        role="group"
        aria-label="Hours"
        className={cn('border-b py-3', isUnsure('hours') && 'text-(--pins-unsure)')}
      >
        <p className={cn('text-[15px]', !isUnsure('hours') && 'text-muted-foreground')}>Hours</p>
        {WEEKDAYS.map((day) => (
          <label key={day} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-3 text-[15px]">
            <span className="text-muted-foreground">{WEEKDAY_LABELS[day]}</span>
            <TextField
              className="h-10"
              placeholder="Not known"
              value={form.hours[day]}
              onChange={(e) => set({ hours: { ...form.hours, [day]: e.target.value } })}
            />
          </label>
        ))}
      </div>
      <Row label="Why go">
        {(id) => (
          <TextField
            id={id}
            value={form.summary}
            onChange={(e) => set({ summary: e.target.value })}
          />
        )}
      </Row>
      <Row label="Know first">
        {(id) => (
          <textarea
            id={id}
            rows={Math.max(1, form.warnings.split('\n').length)}
            placeholder="Queue at weekends"
            className={cn(fieldClass, 'resize-none py-3')}
            value={form.warnings}
            onChange={(e) => set({ warnings: e.target.value })}
          />
        )}
      </Row>
      <Row label="Key points">
        {(id) => (
          <textarea
            id={id}
            rows={Math.max(1, form.keyPoints.split('\n').length)}
            placeholder="One on each line"
            className={cn(fieldClass, 'resize-none py-3')}
            value={form.keyPoints}
            onChange={(e) => set({ keyPoints: e.target.value })}
          />
        )}
      </Row>
      <Row label="Good for">
        {(id) => (
          <TextField
            id={id}
            placeholder="Date night, quiet"
            value={form.vibes}
            onChange={(e) => set({ vibes: e.target.value })}
          />
        )}
      </Row>
      {problems.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 pt-3 text-sm text-destructive">
          {problems.map((problem) => (
            <li key={problem}>{PROBLEM_COPY[problem]}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
