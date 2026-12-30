import { useRef, useState } from 'react'
import { isSameDay } from '../../domain/calendar-day.entity'
import {
  draftFromForm,
  formFromEvent,
  isFormChanged,
  type EventForm,
} from '../../domain/calendar-event-form.entity'
import {
  draftOf,
  type CalendarEvent,
  type EventDraft,
  type EventOnDay,
} from '../../domain/calendar-event.entity'
import { isNewEvent, withSlot, withStart } from '../../domain/calendar-new-event.entity'
import type { Result } from '@/lib/result'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useCalendarEdit } from './use-calendar-edit.hook'
import { useCalendarFilter } from './use-calendar-filter.hook'
import { SAVE_COPY, useCalendarStore, type SaveProblem } from './use-calendar-store.hook'

type Editing = {
  /** Where the form was opened from, while another event may have been picked since. */
  from: EventOnDay
  /** The event as the form started from it. The one in the store moves on as the calendar is read. */
  event: CalendarEvent
  start: EventForm
  form: EventForm
}

/** `close` puts the sheet away; `cancel` goes back from the form to the event, if there is one. */
type Leaving = 'close' | 'cancel'

type EditorOptions = {
  opened: EventOnDay | null
  onClose: () => void
  /** Goes back to the event being edited, when another was picked and the person keeps editing. */
  onReopen: (event: EventOnDay) => void
}

/** There is one new event at a time: another empty spot is the same one on another time. */
const isSamePick = (a: EventOnDay, b: EventOnDay) =>
  a.event.id === b.event.id && (isNewEvent(a.event) || isSameDay(a.day, b.day))

const editingFrom = (from: EventOnDay, event: CalendarEvent): Editing => {
  const form = formFromEvent(event)
  return { from, event, start: form, form }
}

/** Another empty spot was picked: the form goes there with what was typed so far. */
const movedTo = (editing: Editing, to: EventOnDay): Editing => {
  const { startsAt, endsAt } = to.event
  const slot = { startsAt, endsAt: endsAt ?? startsAt }
  return {
    from: to,
    event: to.event,
    start: withSlot(editing.start, slot),
    form: withSlot(editing.form, slot),
  }
}

/**
 * The event sheet's form: what is typed, saving it, and the questions that come up on the way.
 * Nothing typed goes without a question, and nothing the other person did is written over unseen.
 * A new event (`blankEvent`) is only ever its form: there is nothing to show without one.
 */
export const useCalendarEventEditor = ({ opened, onClose, onReopen }: EditorOptions) => {
  const { data, save, now } = useCalendarStore()
  const { saveEdit } = useCalendarEdit()
  const { show } = useCalendarFilter()
  const { isBusy, once } = useOneAtATime()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  const [hasClashed, setHasClashed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Tells an answer that comes back whether its form is still the one on the screen.
  const formNumber = useRef(0)
  // One id for as long as a new event is being saved, so trying again cannot add it twice.
  const newId = useRef<string | null>(null)

  const isChanged = editing !== null && isFormChanged(editing.start, editing.form)
  const isElsewhere = editing !== null && opened !== null && !isSamePick(editing.from, opened)
  if (opened && isNewEvent(opened.event) && !(isElsewhere && isChanged)) {
    if (!editing || isElsewhere) setEditing(editingFrom(opened, opened.event))
    else if (editing.from.event !== opened.event) setEditing(movedTo(editing, opened))
  }
  // Another event was picked and nothing was typed: the form has nothing to stay for.
  else if (isElsewhere && !isChanged) setEditing(null)

  const shown = isElsewhere && isChanged ? editing.from : opened
  const found = data.events.find((event) => event.id === shown?.event.id)
  const event = found ?? editing?.event ?? null
  const isAdding = editing !== null && isNewEvent(editing.event)

  const endForm = () => {
    formNumber.current += 1
    newId.current = null
    setEditing(null)
    setLeaving(null)
    setHasClashed(false)
    setError(null)
  }

  const start = () => {
    if (!shown || !found) return
    endForm()
    setEditing(editingFrom(shown, found))
  }

  const set = <K extends keyof EventForm>(field: K, value: EventForm[K]) =>
    setEditing(
      (current) =>
        current && {
          ...current,
          form:
            field === 'startTime' && isNewEvent(current.event)
              ? withStart(current.form, String(value))
              : { ...current.form, [field]: value },
        },
    )

  const leaveNow = (how: Leaving) => {
    endForm()
    // Without its form a new event is nothing, unless another event is waiting to be shown.
    if (how === 'close' || (isAdding && !isElsewhere)) onClose()
  }

  const leave = (how: Leaving) => (isChanged ? setLeaving(how) : leaveNow(how))

  const keepEditing = () => {
    setLeaving(null)
    if (isElsewhere) onReopen(editing.from)
  }

  // Another event is already picked, so dropping the form is all it takes to show it.
  const discard = () => leaveNow(isElsewhere ? 'cancel' : (leaving ?? 'cancel'))

  /** Checks the form, sends it, and deals with the answer. */
  const send = (
    saveDraft: (draft: EventDraft) => Promise<Result<void, SaveProblem>>,
  ): Promise<void> =>
    once(async () => {
      if (!editing) return
      setError(null)
      const parsed = draftFromForm(editing.form)
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Check the details and try again.')
        return
      }
      const number = formNumber.current
      const result = await saveDraft(parsed.data)
      // What was just saved must not vanish behind a badge that is turned off.
      if (result.ok) show(parsed.data.badgeId)
      if (formNumber.current !== number) {
        // They dropped the form while it was being saved, so there is nowhere else to say it.
        if (!result.ok) toast.error(SAVE_COPY[result.error])
      } else if (result.ok) leaveNow('cancel')
      else if (result.error === 'changed-meanwhile') setHasClashed(true)
      else setError(SAVE_COPY[result.error])
    }).then(() => undefined)

  const saveOver = (before: CalendarEvent) =>
    send((draft) => saveEdit(before, draft, `Saved ${draft.title}`))

  /** Adds the new event. Once an earlier try turns out to have got through, that one is changed. */
  const add = async () => {
    if (!editing?.form.title.trim()) {
      setError('Give it a title first.')
      return
    }
    const id = (newId.current ??= crypto.randomUUID())
    const kept = data.events.find((item) => item.id === id)
    await send(async (draft) => {
      const result = kept
        ? await save({ type: 'saveEvent', id, draft, was: draftOf(kept) })
        : await save({ type: 'addEvent', id, draft, now })
      if (result.ok) toast(`Added ${draft.title}`)
      return result
    })
  }

  const isGone = editing !== null && !found && !isAdding
  const isClash = hasClashed && !isGone

  const submit = async () => {
    // While there is something to choose, Enter must not choose it.
    if (isAdding) await add()
    else if (editing && !isClash && !isGone) await saveOver(editing.event)
  }

  const keepMine = async () => {
    if (found) await saveOver(found)
  }

  /** Brings the same event back, so its skipped days stay, and saves what was typed on it. */
  const addAgain = async () => {
    if (!editing) return
    const { event: before } = editing
    await send(async (draft) => {
      const restored = await save({ type: 'restoreEvents', events: [before] })
      if (!restored.ok) return restored
      const was = draftOf(before)
      const result = await save({ type: 'saveEvent', id: before.id, draft, was })
      if (result.ok) toast(`Added ${draft.title} again`)
      return result
    })
  }

  const yours = editing && draftFromForm(editing.form)

  return {
    /** The event on the sheet, and the day it was tapped on. */
    opened: shown,
    /** That event as it is now, or as the form knew it once it is deleted; null shows no sheet. */
    event: opened && event,
    form: editing?.form ?? null,
    /** What the sheet or the panel around it is headed. */
    title: isAdding ? 'New event' : editing ? 'Edit event' : (event?.title ?? ''),
    /** True while the form is for an event that isn't there yet. */
    isAdding,
    /** What the question over unsaved changes calls it. */
    about: isAdding ? 'your new event' : (event?.title ?? ''),
    error,
    isBusy,
    /** True while "You have unsaved changes" waits for an answer. */
    isAsking: isChanged && (leaving !== null || isElsewhere),
    /** The other person's version beside this one, after a save was refused. */
    clash:
      isClash && found
        ? { theirs: draftOf(found), yours: yours?.success ? yours.data : null }
        : null,
    /** True when the other person deleted the event under the form. */
    isGone,
    start,
    set,
    leave,
    leaveNow,
    keepEditing,
    discard,
    submit,
    useLatest: endForm,
    keepMine,
    addAgain,
  }
}

export type CalendarEventEditor = ReturnType<typeof useCalendarEventEditor>
