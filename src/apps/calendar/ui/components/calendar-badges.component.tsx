'use client'

import { useState } from 'react'
import { badgeChangeSchema, sortBadges, type Badge } from '../../domain/calendar-badge.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { CalendarBadgeDot } from './calendar-badge-dot.component'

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

/** In Settings: who events are for. Pick one to rename it or change its colour, for you both. */
export const CalendarBadges = () => {
  const { data } = useCalendarStore()
  const [editing, setEditing] = useState<Badge | null>(null)
  return (
    <GlassPanel
      as="section"
      isFramed
      aria-labelledby="calendar-badges-heading"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id="calendar-badges-heading" className="type-heading">
        Badges
      </h2>
      <p className="type-caption">
        Who an event is for. A new name or colour shows for both of you.
      </p>
      <ul className="flex flex-col">
        {sortBadges(data.badges).map((badge) => (
          <li key={badge.id} className="flex min-h-12 items-center gap-3 border-b last:border-0">
            <CalendarBadgeDot badge={badge} className="size-4" />
            <span className="min-w-0 truncate font-medium">{badge.name}</span>
            <Button
              variant="ghost"
              className="ml-auto text-sm"
              onClick={() => setEditing(badge)}
              aria-label={`Edit badge ${badge.name}`}
            >
              Edit
            </Button>
          </li>
        ))}
      </ul>
      {editing && <BadgeSheet key={editing.id} badge={editing} onClose={() => setEditing(null)} />}
    </GlassPanel>
  )
}
