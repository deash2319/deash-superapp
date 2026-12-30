'use client'

import type { ReactNode } from 'react'
import { sortBadges } from '../../domain/calendar-badge.entity'
import { fallsOnDay, type EventOnDay } from '../../domain/calendar-event.entity'
import { recurrenceLabel, whenLabel } from '../../domain/calendar-label.entity'
import { useCalendarDeleteOne } from '../hooks/use-calendar-delete-one.hook'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarEventEditor } from '../hooks/use-calendar-event-editor.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { UnsavedChanges } from '@/lib/ui/unsaved-changes'
import { CalendarEditClash } from './calendar-edit-clash.component'
import { CalendarEditGone } from './calendar-edit-gone.component'
import { CalendarEventForm } from './calendar-event-form.component'

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="mb-1.5 block text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
    <dd className="break-words">{children}</dd>
  </div>
)

type CalendarEventSheetProps = {
  /** The event and the day it was tapped on; null keeps the sheet closed. */
  opened: EventOnDay | null
  onClose: () => void
  /** Goes back to an event whose form still has something typed, after another was picked. */
  onReopen: (event: EventOnDay) => void
}

/** Shows an event, edits it, or deletes it (one repeat or the whole series). */
export const CalendarEventSheet = ({ opened, onClose, onReopen }: CalendarEventSheetProps) => {
  const { data, now } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const deleteOne = useCalendarDeleteOne()
  const editor = useCalendarEventEditor({ opened, onClose, onReopen })
  const { event, form } = editor
  if (!event || !editor.opened) return null
  const { day } = editor.opened
  // An edit can move a series off the day that was tapped; then that day has nothing to delete.
  const isOnDay = fallsOnDay(event, day)

  const badges = sortBadges(data.badges)
  const badge = badges.find((item) => item.id === event.badgeId)

  const deleteThisOne = () => {
    deleteOne(event, day)
    onClose()
  }

  const deleteAll = () => {
    deleteEvents([event.id])
    onClose()
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && editor.leave('close')}
      title={form ? 'Edit event' : event.title}
    >
      {form ? (
        <>
          {editor.isAsking && (
            <UnsavedChanges
              about={event.title}
              onKeepEditing={editor.keepEditing}
              onDiscard={editor.discard}
              className="border-primary"
              takesFocus
            />
          )}
          <form
            noValidate
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault()
              void editor.submit()
            }}
          >
            {/* Off while saving, so nothing is typed that the save would not have. */}
            <fieldset disabled={editor.isBusy} className="flex min-w-0 flex-col gap-4">
              <CalendarEventForm
                form={form}
                badges={badges}
                isRepeat={event.recurrence !== null}
                onChange={editor.set}
              />
              {editor.error && (
                <p role="alert" className="text-sm text-destructive">
                  {editor.error}
                </p>
              )}
              {editor.clash ? (
                <CalendarEditClash
                  {...editor.clash}
                  badges={badges}
                  now={now}
                  isBusy={editor.isBusy}
                  onUseLatest={editor.useLatest}
                  onKeepMine={() => void editor.keepMine()}
                />
              ) : editor.isGone ? (
                <CalendarEditGone
                  isBusy={editor.isBusy}
                  onAddAgain={() => void editor.addAgain()}
                  onClose={() => editor.leaveNow('close')}
                />
              ) : (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => editor.leave('cancel')}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1" aria-busy={editor.isBusy}>
                    Save
                  </Button>
                </div>
              )}
            </fieldset>
          </form>
        </>
      ) : (
        <>
          <dl className="flex flex-col gap-4">
            <Detail label="Who">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full bg-muted-foreground"
                  style={badge ? { background: badge.colour } : undefined}
                />
                {badge?.name ?? 'Nobody'}
              </span>
            </Detail>
            <Detail label="When">{whenLabel(event, isOnDay ? day : event.startsAt, now)}</Detail>
            {event.recurrence && <Detail label="Repeats">{recurrenceLabel(event)}</Detail>}
            {event.location && <Detail label="Location">{event.location}</Detail>}
            {event.notes && <Detail label="Notes">{event.notes}</Detail>}
            {event.link && (
              <Detail label="Link">
                <a
                  href={event.link}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {event.link}
                </a>
              </Detail>
            )}
          </dl>
          <div className="flex flex-col gap-2 border-t pt-4">
            <Button size="block" onClick={editor.start}>
              Edit
            </Button>
            {event.recurrence ? (
              <div className="flex gap-2">
                {isOnDay && (
                  <Button
                    variant="ghost"
                    className="flex-1 text-destructive"
                    onClick={deleteThisOne}
                  >
                    Delete this one
                  </Button>
                )}
                <Button variant="ghost" className="flex-1 text-destructive" onClick={deleteAll}>
                  Delete whole series
                </Button>
              </div>
            ) : (
              <Button variant="ghost" className="text-destructive" onClick={deleteAll}>
                Delete
              </Button>
            )}
          </div>
        </>
      )}
    </Sheet>
  )
}
