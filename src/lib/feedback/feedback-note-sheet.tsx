'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { ArchiveIcon, InboxIcon, PencilIcon, RotateCcwIcon } from 'lucide-react'
import { CLOSED_COPY, ClosedBadge, FollowUpBadge, KIND_COPY, KindBadge } from './feedback-badges'
import { FeedbackChoice } from './feedback-choice'
import { formatShortDate, GONE_COPY, OFFLINE_COPY } from './feedback-copy'
import {
  CLOSED_STATUSES,
  FEEDBACK_BODY_MAX,
  FEEDBACK_FOLLOW_UP_MAX,
  FEEDBACK_KINDS,
  FEEDBACK_REMARK_MAX,
  isClosed,
  screenLabel,
  type ClosedStatus,
  type FeedbackKind,
  type FeedbackNote,
  type FeedbackStatus,
  type FeedbackStatusChange,
} from './feedback-note.entity'
import type { FeedbackStoreError } from './feedback.store'
import { getFeedbackStore } from './use-feedback.hook'

const fieldClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

const failed = (error: FeedbackStoreError) =>
  toast.error(error === 'unreachable' ? OFFLINE_COPY : GONE_COPY)

type NoteActionsProps = { note: FeedbackNote; storeAppSlug?: string; onDone: () => void }

/** Close an open note as done or won't do, with a remark; it starts from the last remark. */
const CloseForm = ({ note, storeAppSlug, onDone }: NoteActionsProps) => {
  const [status, setStatus] = useState<ClosedStatus>('done')
  const [remark, setRemark] = useState(note.closeRemark ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const needsRemark = status === 'wont_do'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.setStatus(note.id, { status, remark })
    setIsSaving(false)
    if (!result.ok) {
      failed(result.error)
      return
    }
    toast(`Closed as ${CLOSED_COPY[status].label}`, {
      action: { label: 'Undo', onClick: () => void store.setStatus(note.id, { status: 'open' }) },
    })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-t pt-4">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 type-caption">Close as</legend>
        <div className="flex gap-1 rounded-md bg-secondary p-1">
          {CLOSED_STATUSES.map((value) => (
            <label
              key={value}
              className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[calc(var(--radius)-0.25rem)] text-sm font-medium text-muted-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name="feedback-close-as"
                value={value}
                checked={status === value}
                onChange={() => setStatus(value)}
                className="sr-only"
              />
              {CLOSED_COPY[value].label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5 type-caption">
        {needsRemark ? 'Remark (needed for won’t do)' : 'Remark (optional)'}
        <textarea
          rows={3}
          maxLength={FEEDBACK_REMARK_MAX}
          placeholder={needsRemark ? 'Why not?' : 'What was done?'}
          value={remark}
          onChange={(change) => setRemark(change.target.value)}
          className={fieldClass}
        />
      </label>
      <Button type="submit" size="block" disabled={isSaving || (needsRemark && !remark.trim())}>
        Close note
      </Button>
    </form>
  )
}

/** Open a closed note again; Undo closes it the way it was. */
const ReopenButton = ({ note, storeAppSlug, onDone }: NoteActionsProps) => {
  const reopen = async () => {
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.setStatus(note.id, { status: 'open' })
    if (!result.ok) {
      failed(result.error)
      return
    }
    const closedAs = note.status === 'wont_do' ? 'wont_do' : 'done'
    toast('Opened again', {
      action: {
        label: 'Undo',
        onClick: () =>
          void store.setStatus(note.id, { status: closedAs, remark: note.closeRemark }),
      },
    })
    onDone()
  }
  return (
    <Button size="block" variant="secondary" onClick={() => void reopen()}>
      Reopen
    </Button>
  )
}

/**
 * For a done note whose fix didn't work: says what is still wrong and puts it back in Open as a
 * follow-up. Undo closes it as done again, with its remark.
 */
const NotFixedForm = ({ note, storeAppSlug, onDone }: NoteActionsProps) => {
  const [isWriting, setIsWriting] = useState(false)
  const [still, setStill] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.setStatus(note.id, { status: 'follow_up', note: still })
    setIsSaving(false)
    if (!result.ok) {
      failed(result.error)
      return
    }
    toast('Back in Open as a follow-up', {
      action: {
        label: 'Undo',
        onClick: () => void store.setStatus(note.id, { status: 'done', remark: note.closeRemark }),
      },
    })
    onDone()
  }

  if (!isWriting) {
    return (
      <Button size="block" variant="secondary" onClick={() => setIsWriting(true)}>
        <RotateCcwIcon aria-hidden />
        Not fixed yet
      </Button>
    )
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-t pt-4">
      <label className="flex flex-col gap-1.5 type-caption">
        What&apos;s still wrong?
        <textarea
          rows={3}
          maxLength={FEEDBACK_FOLLOW_UP_MAX}
          placeholder="What happens now, and what did you expect?"
          value={still}
          onChange={(change) => setStill(change.target.value)}
          className={fieldClass}
        />
      </label>
      <Button type="submit" size="block" disabled={isSaving || !still.trim()}>
        Send back as follow-up
      </Button>
    </form>
  )
}

/**
 * Changes a note after it was sent (feedback of 22 Dec): its words, Idea or Bug, and its remark,
 * which an open note can keep too. Undo puts the old words, kind and remark back.
 */
const EditForm = ({ note, storeAppSlug, onDone }: NoteActionsProps) => {
  const [kind, setKind] = useState<FeedbackKind>(note.kind)
  const [body, setBody] = useState(note.body)
  const [remark, setRemark] = useState(note.closeRemark ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const needsRemark = note.status === 'wont_do'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.edit(note.id, { kind, body, remark })
    setIsSaving(false)
    if (!result.ok) {
      failed(result.error)
      return
    }
    toast('Note saved', {
      action: {
        label: 'Undo',
        onClick: () =>
          void store.edit(note.id, { kind: note.kind, body: note.body, remark: note.closeRemark }),
      },
    })
    onDone()
  }

  return (
    <form aria-label="Edit note" onSubmit={submit} className="flex flex-col gap-3">
      <FeedbackChoice
        name="feedback-edit-kind"
        label="Idea or bug"
        value={kind}
        options={FEEDBACK_KINDS.map((value) => ({ value, label: KIND_COPY[value].label }))}
        onChange={setKind}
      />
      <label className="flex flex-col gap-1.5 type-caption">
        Note
        <textarea
          rows={4}
          maxLength={FEEDBACK_BODY_MAX}
          value={body}
          onChange={(change) => setBody(change.target.value)}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 type-caption">
        {needsRemark ? 'Remark (needed for won’t do)' : 'Remark (optional)'}
        <textarea
          rows={3}
          maxLength={FEEDBACK_REMARK_MAX}
          placeholder="Anything to add: more detail, or what was done"
          value={remark}
          onChange={(change) => setRemark(change.target.value)}
          className={fieldClass}
        />
      </label>
      <div className="flex gap-2">
        <Button
          type="submit"
          className="flex-1"
          disabled={isSaving || !body.trim() || (needsRemark && !remark.trim())}
        >
          Save changes
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

type Move = 'open' | 'backlog'

const MOVE_COPY: Record<Move, { label: string; toast: string; Icon: typeof ArchiveIcon }> = {
  backlog: { label: 'Move to backlog', toast: 'Moved to backlog', Icon: ArchiveIcon },
  open: { label: 'Move back to open', toast: 'Moved back to open', Icon: InboxIcon },
}

/** Undo puts the note back where it was: open or backlog, as both carry no close time. */
const undoTo = (status: FeedbackStatus): Move => (status === 'backlog' ? 'backlog' : 'open')

/** Parks an open note for later, or brings a parked one back to Open. */
const MoveButton = ({ note, storeAppSlug, onDone, to }: NoteActionsProps & { to: Move }) => {
  const { label, toast: done, Icon } = MOVE_COPY[to]
  const move = async () => {
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.setStatus(note.id, { status: to })
    if (!result.ok) {
      failed(result.error)
      return
    }
    const back: FeedbackStatusChange =
      note.status === 'follow_up' && note.followUpNote
        ? { status: 'follow_up', note: note.followUpNote }
        : { status: undoTo(note.status) }
    toast(done, {
      action: { label: 'Undo', onClick: () => void store.setStatus(note.id, back) },
    })
    onDone()
  }
  return (
    <Button size="block" variant="secondary" onClick={() => void move()}>
      <Icon aria-hidden />
      {label}
    </Button>
  )
}

export type FeedbackNoteSheetProps = {
  /** The note to show; null keeps the sheet shut. */
  note: FeedbackNote | null
  /** The app the note is about; empty inside that app's own Settings. */
  appName: string
  /** The list the note was opened from: its app's, or the hub's when left out. */
  storeAppSlug?: string
  onClose: () => void
}

/**
 * One note in full: what was written, how it was closed and by whom, and what to do next: close
 * it, park it in the backlog or bring it back, open it again, or delete it.
 */
export const FeedbackNoteSheet = ({
  note,
  appName,
  storeAppSlug,
  onClose,
}: FeedbackNoteSheetProps) => {
  if (!note) return null
  return (
    <NoteSheetBody
      key={note.id}
      note={note}
      appName={appName}
      storeAppSlug={storeAppSlug}
      onClose={onClose}
    />
  )
}

const NoteSheetBody = ({
  note,
  appName,
  storeAppSlug,
  onClose,
}: FeedbackNoteSheetProps & { note: FeedbackNote }) => {
  const [isEditing, setIsEditing] = useState(false)
  const closed = isClosed(note)

  // The other person may have deleted the note meanwhile; the list is read again either way.
  const remove = async () => {
    const store = getFeedbackStore(storeAppSlug)
    const result = await store.remove(note.id)
    if (!result.ok) {
      failed(result.error)
      return
    }
    toast('Note deleted', { action: { label: 'Undo', onClick: () => void store.restore(note.id) } })
    onClose()
  }

  return (
    <Sheet
      title={`${KIND_COPY[note.kind].label} note`}
      open
      onOpenChange={(open) => !open && onClose()}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption">
        <KindBadge kind={note.kind} />
        <span>
          {note.authorName && `${note.authorName} · `}
          {appName && `${appName} · `}
          {screenLabel(note.appSlug, note.screen)} · {formatShortDate(note.createdAt)}
        </span>
      </p>
      {isEditing ? (
        <EditForm note={note} storeAppSlug={storeAppSlug} onDone={() => setIsEditing(false)} />
      ) : (
        <>
          <p className="whitespace-pre-wrap">{note.body}</p>
          <Button variant="ghost" className="self-start" onClick={() => setIsEditing(true)}>
            <PencilIcon aria-hidden />
            Edit note
          </Button>
        </>
      )}
      {(note.status === 'open' || note.status === 'backlog') && note.closeRemark && !isEditing && (
        <section aria-label="Remark" className="flex flex-col gap-1 rounded-md bg-secondary p-3">
          <p className="type-caption">Remark</p>
          <p className="whitespace-pre-wrap">{note.closeRemark}</p>
        </section>
      )}
      {note.photoUrl && (
        <a href={note.photoUrl} target="_blank" rel="noreferrer" className="self-start">
          {/* A signed Supabase address; next/image would need its host set up for one picture. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={note.photoUrl}
            alt="Screenshot attached to the note"
            className="max-h-80 rounded-md border object-contain"
          />
        </a>
      )}
      {note.photoPath && !note.photoUrl && (
        <p className="type-caption">The screenshot could not be loaded. Reopen to try again.</p>
      )}

      {(note.status === 'done' || note.status === 'wont_do') && (
        <section
          aria-label="How it was closed"
          className="flex flex-col gap-2 rounded-md bg-secondary p-3"
        >
          <p className="flex flex-wrap items-center gap-2 type-caption">
            <ClosedBadge status={note.status} />
            <span>
              {note.closedByName ? `Closed by ${note.closedByName}` : 'Closed'}
              {note.doneAt && ` on ${formatShortDate(note.doneAt)}`}
            </span>
          </p>
          <p className="whitespace-pre-wrap">{note.closeRemark ?? 'No remark.'}</p>
        </section>
      )}

      {note.status === 'follow_up' && (
        <section aria-label="Follow-up" className="flex flex-col gap-2 rounded-md bg-secondary p-3">
          <p className="flex flex-wrap items-center gap-2 type-caption">
            <FollowUpBadge />
            <span>The last fix didn&apos;t work.</span>
          </p>
          {note.closeRemark && (
            <p className="whitespace-pre-wrap">
              <span className="type-caption">Tried before: </span>
              {note.closeRemark}
            </p>
          )}
          <p className="whitespace-pre-wrap">
            <span className="type-caption">Still wrong: </span>
            {note.followUpNote}
          </p>
        </section>
      )}

      {closed ? (
        <>
          <ReopenButton note={note} storeAppSlug={storeAppSlug} onDone={onClose} />
          {note.status === 'done' && (
            <NotFixedForm key={note.id} note={note} storeAppSlug={storeAppSlug} onDone={onClose} />
          )}
        </>
      ) : (
        <>
          <MoveButton
            note={note}
            storeAppSlug={storeAppSlug}
            onDone={onClose}
            to={note.status === 'backlog' ? 'open' : 'backlog'}
          />
          <CloseForm key={note.id} note={note} storeAppSlug={storeAppSlug} onDone={onClose} />
        </>
      )}
      <Button variant="ghost" onClick={() => void remove()}>
        Delete note
      </Button>
    </Sheet>
  )
}
