'use client'

import { BugIcon, LightbulbIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import {
  appsWithNotes,
  filterNotes,
  screenLabel,
  type FeedbackKind,
  type FeedbackNote,
  type FeedbackStatus,
} from '@/lib/feedback/feedback-note.entity'
import { FeedbackNoteForm } from '@/lib/feedback/feedback-note-form'
import { getFeedbackStore, useFeedbackNotes } from '@/lib/feedback/use-feedback.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { EmptyState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'

type App = { slug: string; name: string }
type HubFeedbackProps = { apps: readonly App[] }

const KIND_COPY: Record<FeedbackKind, { label: string; plural: string; Icon: typeof BugIcon }> = {
  idea: { label: 'Idea', plural: 'Ideas', Icon: LightbulbIcon },
  bug: { label: 'Bug', plural: 'Bugs', Icon: BugIcon },
}

const shortDate = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })

const segment =
  'flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[11px] text-sm font-medium text-(--hub-muted) has-checked:bg-card has-checked:font-bold has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50'

type ChoiceProps<T extends string> = {
  name: string
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}

const Choice = <T extends string>({ name, label, value, options, onChange }: ChoiceProps<T>) => (
  <fieldset className="flex rounded-[14px] bg-secondary p-1">
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label key={option.value} className={segment}>
        <input
          type="radio"
          name={name}
          value={option.value}
          checked={value === option.value}
          onChange={() => onChange(option.value)}
          className="sr-only"
        />
        {option.label}
      </label>
    ))}
  </fieldset>
)

type NoteCardProps = { note: FeedbackNote; appName: string }

const NoteCard = ({ note, appName }: NoteCardProps) => {
  const { label, Icon } = KIND_COPY[note.kind]
  const store = getFeedbackStore()
  const isOpen = note.status === 'open'

  const remove = async () => {
    await store.remove(note.id)
    toast('Note deleted', { action: { label: 'Undo', onClick: () => void store.restore(note.id) } })
  }

  const toggle = async () => {
    await store.setStatus(note.id, isOpen ? 'done' : 'open')
    toast(isOpen ? 'Marked done' : 'Opened again', {
      action: { label: 'Undo', onClick: () => void store.setStatus(note.id, note.status) },
    })
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-card p-4 text-card-foreground">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-(--hub-muted)">
        <span className="inline-flex items-center gap-1 rounded-full border border-current px-2 py-0.5 font-medium">
          <Icon aria-hidden className="size-3.5" />
          {label}
        </span>
        <span>
          {appName} · {screenLabel(note.appSlug, note.screen)}
        </span>
        <span className="ml-auto">
          {note.doneAt ? `Done ${shortDate.format(note.doneAt)}` : shortDate.format(note.createdAt)}
        </span>
      </p>
      <p className={isOpen ? 'whitespace-pre-wrap' : 'whitespace-pre-wrap text-(--hub-muted)'}>
        {note.body}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => void toggle()}>
          {isOpen ? 'Mark done' : 'Reopen'}
        </Button>
        <Button variant="ghost" onClick={() => void remove()}>
          Delete
        </Button>
      </div>
    </li>
  )
}

type KindFilter = FeedbackKind | 'all'

/** Every idea and bug report from the apps, to decide what to work on next. */
export const HubFeedback = ({ apps }: HubFeedbackProps) => {
  const notes = useFeedbackNotes()
  const [status, setStatus] = useState<FeedbackStatus>('open')
  const [kind, setKind] = useState<KindFilter>('all')
  const [appSlug, setAppSlug] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  const nameOf = (slug: string) => apps.find((app) => app.slug === slug)?.name ?? slug
  const count = (wanted: FeedbackStatus) => notes?.filter((note) => note.status === wanted).length

  const shown = notes
    ? filterNotes(notes, {
        status,
        appSlug: appSlug || undefined,
        kind: kind === 'all' ? undefined : kind,
      })
    : []

  return (
    <div className="flex flex-col gap-4 px-5 pt-8 pb-6 lg:max-w-3xl lg:px-14 lg:pt-12">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="hub-serif text-3xl font-semibold">Feedback</h1>
          <p className="mt-1 text-sm text-(--hub-muted)">
            Ideas and bugs from every app. Write one from an app&apos;s Settings, or here.
          </p>
        </div>
        <Sheet
          title="New note"
          open={isAdding}
          onOpenChange={setIsAdding}
          trigger={
            <Button className="shrink-0">
              <PlusIcon aria-hidden />
              Add
            </Button>
          }
        >
          <FeedbackNoteForm
            appSlug={apps[0]?.slug ?? 'shell'}
            apps={apps}
            onSaved={() => setIsAdding(false)}
          />
        </Sheet>
      </header>

      {notes === null ? (
        <LoadingState />
      ) : (
        <>
          <Choice
            name="feedback-status"
            label="Show"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'open', label: `Open (${count('open')})` },
              { value: 'done', label: `Done (${count('done')})` },
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="sm:flex-1">
              <Choice
                name="feedback-kind"
                label="Kind"
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'idea', label: KIND_COPY.idea.plural },
                  { value: 'bug', label: KIND_COPY.bug.plural },
                ]}
              />
            </div>
            <label className="sm:flex-1">
              <span className="sr-only">Filter by app</span>
              <select
                value={appSlug}
                onChange={(change) => setAppSlug(change.target.value)}
                className="h-12 w-full rounded-[14px] border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">All apps</option>
                {appsWithNotes(notes).map((slug) => (
                  <option key={slug} value={slug}>
                    {nameOf(slug)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {shown.length === 0 ? (
            <EmptyState
              title={status === 'open' ? 'Nothing open' : 'Nothing done yet'}
              message={
                status === 'open'
                  ? 'Write a note from any app’s Settings when something could be better.'
                  : 'Notes you mark done show here.'
              }
            />
          ) : (
            <ul aria-label="Notes" className="flex flex-col gap-3">
              {shown.map((note) => (
                <NoteCard key={note.id} note={note} appName={nameOf(note.appSlug)} />
              ))}
            </ul>
          )}

          <p className="text-center type-caption">
            Notes are kept in this browser for now.{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => {
                if (window.confirm('Replace every note in this browser with the samples?')) {
                  void getFeedbackStore().restart('sample')
                }
              }}
            >
              Load samples
            </button>{' '}
            ·{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => {
                if (window.confirm('Clear every note in this browser?')) {
                  void getFeedbackStore().restart('empty')
                }
              }}
            >
              Start empty
            </button>
          </p>
        </>
      )}
    </div>
  )
}
