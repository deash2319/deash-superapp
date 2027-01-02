import { currencyOf, HOME_COUNTRY } from './pins-country.entity'
import { clockLabel, hoursSchema, type Hours } from './pins-hours.entity'
import { editOf, placeEditSchema, type Place, type PlaceEdit } from './pins-place.entity'
import {
  KINDS,
  WEEKDAYS,
  type Kind,
  type Section,
  type UnsureField,
  type Weekday,
} from './pins.constants'

/** A place as it is typed: everything is text until it is saved. */
export type PlaceForm = {
  name: string
  summary: string
  kind: Kind
  city: string
  area: string
  address: string
  postalCode: string
  priceLow: string
  priceHigh: string
  currency: string
  cuisines: string
  vibes: string
  warnings: string
  keyPoints: string
  hours: Record<Weekday, string>
}

type DaySpans = NonNullable<Hours[Weekday]>

/** A time as people type it: "9", "9am", "2:30pm", "14:30", "midnight". Null when it is none. */
const readTime = (text: string): string | null => {
  const plain = text.trim().toLowerCase().replace(/\s|\./g, '')
  if (plain === 'midnight') return '00:00'
  if (plain === 'noon') return '12:00'
  const match = /^(\d{1,2})(?::?(\d{2}))?(am|pm)?$/.exec(plain)
  if (!match) return null
  const [, hourText, minuteText = '00', half] = match
  const typed = Number(hourText)
  if (half && (typed < 1 || typed > 12)) return null
  const hour = half ? (typed % 12) + (half === 'pm' ? 12 : 0) : typed
  if (hour > 23 || Number(minuteText) > 59) return null
  return `${String(hour).padStart(2, '0')}:${minuteText}`
}

/**
 * One day's hours as typed: "8am–2:30pm, 6pm–10pm", "Closed", "All day", or nothing when nobody
 * knows. `wrong` when it cannot be read, so it is never saved as something else.
 */
export const readDay = (text: string): DaySpans | 'unknown' | 'wrong' => {
  const plain = text.trim().toLowerCase()
  if (plain === '') return 'unknown'
  if (plain === 'closed') return []
  if (plain === 'all day' || plain === '24 hours') return [{ open: '00:00', close: '00:00' }]
  const spans: DaySpans = []
  for (const part of plain.split(',')) {
    const [from, to, ...rest] = part.split(/–|—|-|\bto\b/)
    const open = readTime(from ?? '')
    const close = readTime(to ?? '')
    if (!open || !close || rest.length > 0) return 'wrong'
    spans.push({ open, close })
  }
  return spans
}

/** One day's hours as its field shows them, in the same words `readDay` takes. */
export const dayText = (spans: DaySpans | undefined) => {
  if (!spans) return ''
  if (spans.length === 0) return 'Closed'
  return spans
    .map(({ open, close }) =>
      open === close ? 'All day' : `${clockLabel(open)}–${clockLabel(close)}`,
    )
    .join(', ')
}

const list = (items: readonly string[], between: string) => items.join(between)
const unlist = (text: string, between: RegExp) =>
  text
    .split(between)
    .map((item) => item.trim())
    .filter(Boolean)

/** A place's form as it starts. */
export const formOf = (place: Place): PlaceForm => {
  const { price, ...edit } = editOf(place)
  return {
    name: edit.name,
    summary: edit.summary,
    kind: edit.kind,
    city: edit.city,
    area: edit.area ?? '',
    address: edit.address ?? '',
    postalCode: edit.postalCode ?? '',
    priceLow: price ? String(price.low) : '',
    priceHigh: price ? String(price.high) : '',
    currency: price?.currency ?? currencyOf(place.country) ?? 'SGD',
    cuisines: list(edit.cuisines, ', '),
    vibes: list(edit.vibes, ', '),
    warnings: list(edit.warnings, '\n'),
    keyPoints: list(edit.keyPoints, '\n'),
    hours: Object.fromEntries(WEEKDAYS.map((day) => [day, dayText(place.hours?.[day])])) as Record<
      Weekday,
      string
    >,
  }
}

export const isSameForm = (a: PlaceForm, b: PlaceForm) => JSON.stringify(a) === JSON.stringify(b)

/** Which guesses each typed field settles: what a person wrote is no longer Claude's guess. */
const SETTLES: Partial<Record<keyof PlaceForm, UnsureField>> = {
  name: 'name',
  kind: 'kind',
  city: 'city',
  area: 'area',
  address: 'address',
  postalCode: 'address',
  priceLow: 'price',
  priceHigh: 'price',
  currency: 'price',
  cuisines: 'cuisines',
  hours: 'hours',
}

export type FormProblem = 'name' | 'summary' | 'city' | 'price' | 'hours' | 'other'

const amount = (text: string) => {
  const plain = text.replace(/[$,\s]/g, '')
  return /^\d+(\.\d{1,2})?$/.test(plain) ? Number(plain) : null
}

const sectionOf = (kind: Kind): Section =>
  (KINDS.see as readonly Kind[]).includes(kind) ? 'see' : 'eat'

/** What was typed, ready to save, or the fields that need another look. */
export const readForm = (
  form: PlaceForm,
  place: Place,
): { ok: true; edit: PlaceEdit } | { ok: false; problems: FormProblem[] } => {
  const before = formOf(place)
  const problems: FormProblem[] = []
  const required = (key: 'name' | 'summary' | 'city') => {
    if (!form[key].trim()) problems.push(key)
    return form[key].trim()
  }

  const hasPrice = form.priceLow.trim() !== '' || form.priceHigh.trim() !== ''
  const low = amount(form.priceLow || form.priceHigh)
  const high = amount(form.priceHigh || form.priceLow)
  const isPriceRead = low !== null && high !== null && high >= low
  if (hasPrice && !isPriceRead) problems.push('price')

  const days = WEEKDAYS.map((day) => [day, readDay(form.hours[day])] as const)
  if (days.some(([, spans]) => spans === 'wrong')) problems.push('hours')
  const known = days.filter(([, spans]) => Array.isArray(spans))
  const hours = hoursSchema.safeParse(Object.fromEntries(known))

  const settled = new Set(
    (Object.keys(SETTLES) as (keyof PlaceForm)[])
      .filter((key) => JSON.stringify(form[key]) !== JSON.stringify(before[key]))
      .map((key) => SETTLES[key]),
  )
  const edit: PlaceEdit = {
    name: required('name'),
    summary: required('summary'),
    section: sectionOf(form.kind),
    kind: form.kind,
    country: place.country,
    city: required('city'),
    area: form.area.trim() || null,
    address: form.address.trim() || null,
    postalCode: form.postalCode.trim() || null,
    cuisines: unlist(form.cuisines, /,/),
    price: hasPrice && isPriceRead ? { low, high, currency: form.currency } : null,
    hours: known.length > 0 && hours.success ? hours.data : null,
    vibes: unlist(form.vibes, /,/),
    warnings: unlist(form.warnings, /\n/),
    keyPoints: unlist(form.keyPoints, /\n/),
    unsure: place.unsure.filter((field) => !settled.has(field)),
  }
  if (problems.length > 0) return { ok: false, problems }
  return placeEditSchema.safeParse(edit).success
    ? { ok: true, edit }
    : { ok: false, problems: ['other'] }
}

/** Whether the area is picked from our own list. */
export const hasAreaList = (country: string) => country === HOME_COUNTRY
