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
import type { Result } from '@/lib/result'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useCalendarEdit } from './use-calendar-edit.hook'
import { SAVE_COPY, useCalendarStore, type SaveProblem } from './use-calendar-store.hook'

type Editing = {
  /** Where the form was opened from, while another event may have been picked since. */
  from: EventOnDay
  /** The event as the form started from it. The one in the store moves on as the calendar is read. */
  event: CalendarEvent
  start: EventForm
  form: EventForm
}

/** `close` puts the sheet away; `cancel` goes back from the form to the event. */
type Leaving = 'close' | 'cancel'

type EditorOptions = {
  opened: EventOnDay | null
  onClose: () => void
  /** Goes back to the event being edited, when another was picked and the person keeps editing. */
  onReopen: (event: EventOnDay) => void
}

const isSamePick = (a: EventOnDay, b: EventOnDay) =>
  a.event.id === b.event.id && isSameDay(a.day, b.day)

/**
 * The event sheet's form: what is typed, saving it, and the questions that come up on the way.
 * Nothing typed goes without a question, and nothing the other person did is written over unseen.
 */
export const useCalendarEventEditor = ({ opened, onClose, onReopen }: EditorOptions) => {
  const { data, save } = useCalendarStore()
  const { saveEdit } = useCalendarEdit()
  const { isBusy, once } = useOneAtATime()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  const [hasClashed, setHasClashed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Tells an answer that comes back whether its form is still the one on the screen.
  const formNumber = useRef(0)

  const isChanged = editing !== null && isFormChanged(editing.start, editing.form)
  const isElsewhere = editing !== null && opened !== null && !isSamePick(editing.from, opened)
  // Another event was picked and nothing was typed: the form has nothing to stay for.
  if (isElsewhere && !isChanged) setEditing(null)

  const shown = isElsewhere && isChanged ? editing.from : opened
  const found = data.events.find((event) => event.id === shown?.event.id)
  const event = found ?? editing?.event ?? null

  const endForm = () => {
    formNumber.current += 1
    setEditing(null)
    setLeaving(null)
    setHasClashed(false)
    setError(null)
  }

  const start = () => {
    if (!shown || !found) return
    endForm()
    const form = formFromEvent(found)
    setEditing({ from: shown, event: found, start: form, form })
  }

  const set = <K extends keyof EventForm>(field: K, value: EventForm[K]) =>
    setEditing((current) => current && { ...current, form: { ...current.form, [field]: value } })

  const leaveNow = (how: Leaving) => {
    endForm()
    if (how === 'close') onClose()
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
      if (formNumber.current !== number) {
        // They dropped the form while it was being saved, so there is nowhere else to say it.
        if (!result.ok) toast.error(SAVE_COPY[result.error])
      } else if (result.ok) endForm()
      else if (result.error === 'changed-meanwhile') setHasClashed(true)
      else setError(SAVE_COPY[result.error])
    }).then(() => undefined)

  const saveOver = (before: CalendarEvent) =>
    send((draft) => saveEdit(before, draft, `Saved ${draft.title}`))

  const isGone = editing !== null && !found
  const isClash = hasClashed && !isGone

  const submit = async () => {
    // While there is something to choose, Enter must not choose it.
    if (editing && !isClash && !isGone) await saveOver(editing.event)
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
    title: editing ? 'Edit event' : (event?.title ?? ''),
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
