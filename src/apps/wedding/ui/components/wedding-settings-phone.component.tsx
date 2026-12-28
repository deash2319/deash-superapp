'use client'

import { useId, useState, type FormEvent } from 'react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { MAX_DINNER_PAX, MAX_TABLE_SEATS } from '../../domain/wedding.constants'
import { parsePaxLimit } from '../../domain/wedding-dinner.entity'
import { centsToInput, toCents } from '../../domain/wedding-amount.entity'
import { settingsSchema, type WeddingSettings } from '../../domain/wedding-settings.entity'
import { FIELD_INPUT, FIELD_LABEL } from './wedding-form-parts.component'
import { WeddingPageHeader } from './wedding-page-header.component'
import { WeddingStepper } from './wedding-stepper.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

// The screens a feedback note can be about: the six tabs and Settings itself.
export const FEEDBACK_SCREENS = [
  { path: '/wedding', label: 'Home' },
  { path: '/wedding/guests', label: 'Guests' },
  { path: '/wedding/guests/dinner', label: 'Dinner plan' },
  { path: '/wedding/seating', label: 'Seating' },
  { path: '/wedding/expenses', label: 'Expenses' },
  { path: '/wedding/vendors', label: 'Vendors' },
  { path: '/wedding/todo', label: 'To-do' },
  { path: '/wedding/settings', label: 'Settings' },
] as const

/**
 * What the form sends: a blank budget, dinner limit or reply-by date means none; a budget that
 * isn't a number is turned down (the limit is checked on its own, with its own message).
 */
export const toSettings = (
  weddingDate: string,
  budget: string,
  defaultTableSeats: number,
  dinnerPaxLimit: number | null = null,
  replyBy = '',
): WeddingSettings | null => {
  const trimmed = budget.trim()
  const budgetCents = trimmed === '' ? null : toCents(trimmed)
  if (trimmed !== '' && budgetCents === null) return null
  return {
    weddingDate: weddingDate || null,
    budgetCents,
    defaultTableSeats,
    dinnerPaxLimit,
    replyBy: replyBy || null,
  }
}

/** The wedding date, reply-by date, budget, dinner limit and default seats per table. */
export const WeddingPlannerForm = () => {
  const id = useId()
  const { data, run } = useWeddingStore()
  const { settings } = data
  const [weddingDate, setWeddingDate] = useState(settings.weddingDate ?? '')
  const [budget, setBudget] = useState(
    settings.budgetCents === null ? '' : centsToInput(settings.budgetCents),
  )
  const [seats, setSeats] = useState(settings.defaultTableSeats)
  const [paxLimit, setPaxLimit] = useState(
    settings.dinnerPaxLimit === null ? '' : String(settings.dinnerPaxLimit),
  )
  const [replyBy, setReplyBy] = useState(settings.replyBy ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const limit = parsePaxLimit(paxLimit)
    if (limit === 'invalid')
      return setError(`Enter the dinner limit as a number of people, up to ${MAX_DINNER_PAX}.`)
    const next = toSettings(weddingDate, budget, seats, limit, replyBy)
    if (!next) return setError('Enter the budget as a number, like 8000.')
    const parsed = settingsSchema.safeParse(next)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the settings.')
    setError(null)
    setIsSaving(true)
    await run((app) => app.saveSettings(next), 'Settings saved')
    setIsSaving(false)
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Our wedding" className="flex flex-col">
      <label htmlFor={`${id}-date`} className={FIELD_LABEL}>
        Wedding date
      </label>
      <Input
        id={`${id}-date`}
        type="date"
        value={weddingDate}
        onChange={(event) => setWeddingDate(event.target.value)}
        className={FIELD_INPUT}
      />

      <label htmlFor={`${id}-reply-by`} className={FIELD_LABEL}>
        Reply by
      </label>
      <Input
        id={`${id}-reply-by`}
        type="date"
        value={replyBy}
        aria-describedby={`${id}-reply-by-help`}
        onChange={(event) => setReplyBy(event.target.value)}
        className={FIELD_INPUT}
      />
      <p id={`${id}-reply-by-help`} className="mt-1 text-xs text-muted-foreground">
        Guests can change their answers until this day.
      </p>

      <label htmlFor={`${id}-budget`} className={FIELD_LABEL}>
        Budget (optional)
      </label>
      <Input
        id={`${id}-budget`}
        value={budget}
        inputMode="decimal"
        autoComplete="off"
        placeholder="$0"
        onChange={(event) => setBudget(event.target.value)}
        className={FIELD_INPUT}
      />

      <label htmlFor={`${id}-pax`} className={FIELD_LABEL}>
        Dinner limit, in people (optional)
      </label>
      <Input
        id={`${id}-pax`}
        value={paxLimit}
        inputMode="numeric"
        autoComplete="off"
        placeholder="180"
        onChange={(event) => setPaxLimit(event.target.value)}
        className={FIELD_INPUT}
      />

      <p className={FIELD_LABEL}>Default seats per table</p>
      <WeddingStepper
        label="Default seats per table"
        value={seats}
        min={1}
        max={MAX_TABLE_SEATS}
        onChange={setSeats}
      />

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="block" disabled={isSaving} className="mt-5 h-12 rounded-full">
        Save settings
      </Button>
    </form>
  )
}

/** Sample data only: start again from the sample or from nothing. Nothing when on the database. */
export const WeddingSampleData = () => {
  const { restart } = useWeddingStore()
  if (!restart) return null
  return (
    <section aria-label="Sample data" className="flex flex-col gap-3">
      <h2 className="type-heading">Sample data</h2>
      <p className="type-caption">
        The planner is running on made-up guests and payments because no database is set up here.
        Nothing here is saved.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => restart('sample')}>
          Reset sample
        </Button>
        <Button variant="secondary" onClick={() => restart('empty')}>
          Start empty
        </Button>
      </div>
    </section>
  )
}

/** Settings on a phone: the planner form, the shared Feedback section, and the sample-data switch. */
export const WeddingSettingsPhone = () => {
  const { data, restart } = useWeddingStore()
  return (
    <main className="flex flex-1 flex-col gap-6 pb-8">
      <WeddingPageHeader kicker="Our wedding" title="Settings" />
      <div className="flex flex-col gap-8 px-6">
        {/* Starts again from the saved values when the sample is reset. */}
        <WeddingPlannerForm key={JSON.stringify(data.settings)} />

        <FeedbackEntry appSlug="wedding" screens={FEEDBACK_SCREENS} />
        {restart && (
          <section aria-label="Sample data" className="flex flex-col gap-3">
            <h2 className="type-heading">Sample data</h2>
            <p className="type-caption">
              The planner is running on made-up guests and payments because no database is set up
              here. Nothing here is saved.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => restart('sample')}>
                Reset sample
              </Button>
              <Button variant="secondary" onClick={() => restart('empty')}>
                Start empty
              </Button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
