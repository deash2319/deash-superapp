'use client'

import { BugIcon, LightbulbIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { FEEDBACK_BODY_MAX, FEEDBACK_KINDS, type FeedbackKind } from './feedback-note.entity'
import type { FeedbackScreen } from './feedback-screen'
import { getFeedbackStore } from './use-feedback.hook'

const KINDS: Record<FeedbackKind, { label: string; Icon: typeof BugIcon; prompt: string }> = {
  idea: { label: 'Idea', Icon: LightbulbIcon, prompt: 'What would make this better?' },
  bug: { label: 'Bug', Icon: BugIcon, prompt: 'What went wrong, and what did you expect?' },
}

const fieldClass =
  'w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export type FeedbackNoteFormProps = {
  /** The app the note is about; with `apps`, the one picked first. */
  appSlug: string
  /** Offers a choice of app, for notes written on the hub. */
  apps?: readonly { slug: string; name: string }[]
  /** Offers a choice of screen; without it the note is about the whole app. */
  screens?: readonly FeedbackScreen[]
  defaultScreen?: string | null
  /** The list to save through, so it shows the note at once: an app's, or the hub's if left out. */
  storeAppSlug?: string
  onSaved: () => void
}

/** Writes one idea or bug report into Feedback on Our Hub. */
export const FeedbackNoteForm = ({
  appSlug: defaultApp,
  apps,
  screens = [],
  defaultScreen = null,
  storeAppSlug,
  onSaved,
}: FeedbackNoteFormProps) => {
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [appSlug, setAppSlug] = useState(defaultApp)
  const [screen, setScreen] = useState(defaultScreen ?? '')
  const [body, setBody] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const result = await getFeedbackStore(storeAppSlug).add({
      appSlug,
      screen: screen || null,
      kind,
      body,
    })
    setIsSaving(false)
    if (!result.ok) {
      toast.error(
        result.error === 'unreachable'
          ? 'Could not save the note. Check your connection and try again.'
          : 'Write a note first.',
      )
      return
    }
    toast('Saved to Feedback on Our Hub')
    onSaved()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 type-caption">Kind</legend>
        <div className="flex gap-1 rounded-md bg-secondary p-1">
          {FEEDBACK_KINDS.map((value) => {
            const { label, Icon } = KINDS[value]
            return (
              <label
                key={value}
                className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[calc(var(--radius)-0.25rem)] text-sm font-medium text-muted-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name="feedback-kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-4" />
                {label}
              </label>
            )
          })}
        </div>
      </fieldset>

      {apps && (
        <label className="flex flex-col gap-1.5 type-caption">
          App
          <select
            className={`${fieldClass} h-12`}
            value={appSlug}
            onChange={(change) => setAppSlug(change.target.value)}
          >
            {apps.map((app) => (
              <option key={app.slug} value={app.slug}>
                {app.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {screens.length > 0 && (
        <label className="flex flex-col gap-1.5 type-caption">
          About
          <select
            className={`${fieldClass} h-12`}
            value={screen}
            onChange={(change) => setScreen(change.target.value)}
          >
            <option value="">Whole app</option>
            {screens.map((item) => (
              <option key={item.path} value={item.path}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1.5 type-caption">
        Note
        <textarea
          rows={4}
          maxLength={FEEDBACK_BODY_MAX}
          placeholder={KINDS[kind].prompt}
          value={body}
          onChange={(change) => setBody(change.target.value)}
          className={`${fieldClass} py-2`}
        />
      </label>

      <Button type="submit" size="block" disabled={isSaving || body.trim() === ''}>
        Save note
      </Button>
    </form>
  )
}
