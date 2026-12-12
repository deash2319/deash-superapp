'use client'

import { useState } from 'react'
import { badgeChangeSchema, sortBadges, tint, type Badge } from '../../domain/calendar-badge.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'

type BadgeSheetProps = { badge: Badge; onClose: () => void }

const BadgeSheet = ({ badge, onClose }: BadgeSheetProps) => {
  const { dispatch } = useCalendarStore()
  const [name, setName] = useState(badge.name)
  const [colour, setColour] = useState(badge.colour)
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    const parsed = badgeChangeSchema.safeParse({ name, colour })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the name and colour.')
      return
    }
    dispatch({ type: 'saveBadge', id: badge.id, change: parsed.data })
    onClose()
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={`Badge: ${badge.name}`}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault()
          save()
        }}
      >
        <div>
          <label
            htmlFor="calendar-badge-name"
            className="mb-1.5 block text-xs tracking-wide text-muted-foreground uppercase"
          >
            Name
          </label>
          <Input
            id="calendar-badge-name"
            value={name}
            maxLength={20}
            onChange={(change) => setName(change.target.value)}
          />
        </div>
        <div>
          <label
            htmlFor="calendar-badge-colour"
            className="mb-1.5 block text-xs tracking-wide text-muted-foreground uppercase"
          >
            Colour
          </label>
          <input
            id="calendar-badge-colour"
            type="color"
            value={colour}
            onChange={(change) => setColour(change.target.value)}
            className="h-12 w-full cursor-pointer rounded-md border border-input bg-background p-1"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="block">
          Save
        </Button>
      </form>
    </Sheet>
  )
}

/** Who events are for. Tap one to rename it or change its colour; both people see the change. */
export const CalendarBadges = () => {
  const { data } = useCalendarStore()
  const [editing, setEditing] = useState<Badge | null>(null)
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {sortBadges(data.badges).map((badge) => (
        <button
          key={badge.id}
          type="button"
          onClick={() => setEditing(badge)}
          aria-label={`Edit badge ${badge.name}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1.5 text-xs font-medium"
          style={{ background: tint(badge.colour, 0.14), color: badge.colour }}
        >
          <span
            aria-hidden
            className="size-3.5 rounded-full"
            style={{ background: badge.colour }}
          />
          {badge.name}
        </button>
      ))}
      {editing && <BadgeSheet key={editing.id} badge={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
