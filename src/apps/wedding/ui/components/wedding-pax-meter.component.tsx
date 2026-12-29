'use client'

import { useId, useState, type FormEvent } from 'react'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { Input } from '@/lib/ui/input'
import { MAX_DINNER_PAX } from '../../domain/wedding.constants'
import {
  parsePaxLimit,
  paxStatus,
  type DinnerCounts,
  type PaxTone,
} from '../../domain/wedding-dinner.entity'

const TONE_TEXT: Record<PaxTone, string> = {
  unset: 'text-muted-foreground',
  under: 'text-(--wedding-yes)',
  near: 'text-(--wedding-due)',
  full: 'text-(--wedding-due)',
  over: 'text-(--wedding-no)',
}

const TONE_BAR: Record<PaxTone, string> = {
  unset: 'bg-muted-foreground',
  under: 'bg-primary',
  near: 'bg-(--wedding-due)',
  full: 'bg-(--wedding-due)',
  over: 'bg-(--wedding-no)',
}

/** "38 seats left", "Exactly full", "12 over the limit", or a nudge to set the limit. */
export const paxLine = (headcount: number, limit: number | null) => {
  const status = paxStatus(headcount, limit)
  if (status.tone === 'unset') return 'Set the dinner limit to see how many seats are left.'
  if (status.tone === 'over') return `${status.over} over the limit`
  if (status.tone === 'full') return 'Exactly full'
  return status.left === 1 ? '1 seat left' : `${status.left} seats left`
}

type WeddingPaxMeterProps = {
  counts: DinnerCounts
  limit: number | null
  /** Saves a new limit (null clears it); true when it saved. */
  onSaveLimit: (limit: number | null) => Promise<boolean>
  /** Replaces the phone's side margins, for the desktop layout (ADR-0021). */
  className?: string
}

/**
 * The dinner headcount against the venue's limit: a big number, a bar that turns amber near the
 * limit and red over it, the split by side, and what the whole waitlist coming would make it.
 */
export const WeddingPaxMeter = ({
  counts,
  limit,
  onSaveLimit,
  className,
}: WeddingPaxMeterProps) => {
  const id = useId()
  const [isEditing, setIsEditing] = useState(false)
  const [text, setText] = useState(limit === null ? '' : String(limit))
  const [error, setError] = useState<string | null>(null)
  const status = paxStatus(counts.headcount, limit)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const next = parsePaxLimit(text)
    if (next === 'invalid') return setError(`Enter a number of people, up to ${MAX_DINNER_PAX}.`)
    setError(null)
    if (await onSaveLimit(next)) setIsEditing(false)
  }

  const startEditing = () => {
    setText(limit === null ? '' : String(limit))
    setIsEditing(true)
  }

  return (
    <Card
      as="section"
      aria-label="Dinner headcount"
      className={cn('mx-6 rounded-[18px] border border-input px-4 pt-3.5 pb-3', className)}
    >
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1.5">
          <span className="wedding-display text-[44px] leading-none font-semibold">
            {counts.headcount}
          </span>
          <span className="text-sm text-muted-foreground">
            {limit === null ? 'at dinner' : `of ${limit} at dinner`}
          </span>
        </p>
        {!isEditing && (
          <button
            type="button"
            onClick={startEditing}
            className="h-11 shrink-0 text-sm font-semibold text-(--wedding-link) underline underline-offset-4"
          >
            {limit === null ? 'Set limit' : 'Change limit'}
          </button>
        )}
      </div>
      {limit !== null && (
        <div
          role="meter"
          aria-label="Dinner seats taken"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(counts.headcount, limit)}
          className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn('h-full rounded-full transition-[width]', TONE_BAR[status.tone])}
            style={{ width: `${Math.round(status.fill * 100)}%` }}
          />
        </div>
      )}
      <p aria-live="polite" className={cn('mt-2 text-sm font-semibold', TONE_TEXT[status.tone])}>
        {paxLine(counts.headcount, limit)}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {`Deon ${counts.bySide.deon} · Ash ${counts.bySide.ash} · Both ${counts.bySide.both}`}
        {counts.maybe > 0 && ` · ${counts.withMaybes} if the whole waitlist comes`}
        {counts.saidNo > 0 && ` · ${counts.saidNo} said no`}
      </p>
      {isEditing && (
        <form onSubmit={save} noValidate className="mt-3 flex flex-col gap-2">
          <label htmlFor={`${id}-limit`} className="text-sm font-medium">
            How many people the dinner takes
          </label>
          <div className="flex gap-2">
            <Input
              id={`${id}-limit`}
              value={text}
              inputMode="numeric"
              autoComplete="off"
              placeholder="180"
              autoFocus
              onChange={(event) => setText(event.target.value)}
              className="rounded-xl bg-background"
            />
            <button
              type="submit"
              className="h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="h-11 shrink-0 px-2 text-sm font-medium text-muted-foreground"
            >
              Cancel
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
    </Card>
  )
}
