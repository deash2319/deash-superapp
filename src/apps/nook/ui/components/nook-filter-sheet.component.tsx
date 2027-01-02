'use client'

import { Button } from '@/lib/ui/button'
import { Select } from '@/lib/ui/select'
import { FORMAT_LABELS, FORMATS, type Format } from '../../domain/nook.constants'
import type { Book } from '../../domain/nook-book.entity'
import { filterCount, NO_FILTER, type BookFilter } from '../../domain/nook-library.entity'
import { NookFormSheet } from './nook-form-sheet.component'
import { NookAction } from './nook-header.component'

/** Ratings worth narrowing to, in half stars. */
const RATINGS = [10, 8, 6] as const

type ChoiceProps = {
  label: string
  any: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string | null) => void
}

const Choice = ({ label, any, value, options, onChange }: ChoiceProps) => (
  <label className="flex flex-col gap-1 text-sm text-muted-foreground">
    {label}
    <Select value={value} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">{any}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  </label>
)

const same = (values: Iterable<string>) =>
  [...new Set(values)].sort().map((value) => ({ value, label: value }))

type NookFilterSheetProps = {
  /** The books being looked at: only their own genres and tags are offered. */
  books: readonly Book[]
  filter: BookFilter
  /** How many books the filter leaves. */
  count: number
  onChange: (filter: BookFilter) => void
  isOpen: boolean
  onClose: () => void
}

/** Everything a shelf can be narrowed by, kept in one sheet so the page stays books. */
export const NookFilterSheet = ({
  books,
  filter,
  count,
  onChange,
  isOpen,
  onClose,
}: NookFilterSheetProps) => (
  <NookFormSheet title="Filter" isOpen={isOpen} onClose={onClose}>
    <Choice
      label="Genre"
      any="Any genre"
      value={filter.genre ?? ''}
      options={same(books.flatMap((book) => book.genre ?? []))}
      onChange={(genre) => onChange({ ...filter, genre })}
    />
    <Choice
      label="Tag"
      any="Any tag"
      value={filter.tag ?? ''}
      options={same(books.flatMap((book) => book.tags))}
      onChange={(tag) => onChange({ ...filter, tag })}
    />
    <Choice
      label="Format"
      any="Kobo or paper"
      value={filter.format ?? ''}
      options={FORMATS.map((value) => ({ value, label: FORMAT_LABELS[value] }))}
      onChange={(format) => onChange({ ...filter, format: format as Format | null })}
    />
    <Choice
      label="Rating"
      any="Any rating"
      value={String(filter.atLeast ?? '')}
      options={RATINGS.map((half) => ({
        value: String(half),
        label: half === 10 ? '5 stars' : `${half / 2} stars or more`,
      }))}
      onChange={(atLeast) => onChange({ ...filter, atLeast: atLeast ? Number(atLeast) : null })}
    />
    <Button size="block" onClick={onClose}>
      {`Show ${count} ${count === 1 ? 'book' : 'books'}`}
    </Button>
    {filterCount(filter) > 0 && (
      <NookAction className="self-center" onClick={() => onChange(NO_FILTER)}>
        Clear filter
      </NookAction>
    )}
  </NookFormSheet>
)
