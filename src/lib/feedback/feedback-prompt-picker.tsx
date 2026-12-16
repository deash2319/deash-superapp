'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { KindBadge } from './feedback-badges'
import { isOpen, type FeedbackNote } from './feedback-note.entity'
import { buildFeedbackPrompt } from './feedback-prompt'

type App = { slug: string; name: string }

export type FeedbackPromptPickerProps = {
  /** Every open note on the hub; closed ones are left out. */
  notes: readonly FeedbackNote[]
  apps: readonly App[]
}

export const COPY_FAILED_COPY = 'Could not copy. Select the preview and copy it instead.'

const groupByApp = (notes: readonly FeedbackNote[], nameOf: (slug: string) => string) => {
  const groups = new Map<string, FeedbackNote[]>()
  for (const note of notes) groups.set(note.appSlug, [...(groups.get(note.appSlug) ?? []), note])
  return [...groups.entries()].sort(([a], [b]) => nameOf(a).localeCompare(nameOf(b)))
}

/**
 * Picks open notes (not backlog ones) to turn into a prompt for an IDE agent. Every note starts ticked, and copying
 * the prompt changes nothing about the notes.
 */
export const FeedbackPromptPicker = ({ notes, apps }: FeedbackPromptPickerProps) => {
  // Keeps the notes left out, so a note written while the picker is open starts ticked.
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set())

  const nameOf = (slug: string) => apps.find((app) => app.slug === slug)?.name ?? slug
  // Backlog notes are parked for later, so they stay out of this round's prompt.
  const open = notes.filter(isOpen)
  const chosen = open.filter((note) => !leftOut.has(note.id))
  const prompt = buildFeedbackPrompt({ notes: chosen, appName: nameOf })

  if (open.length === 0) {
    return <EmptyState title="Nothing open" message="Open notes show here to pick from." />
  }

  const toggle = (id: string) =>
    setLeftOut((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      toast(`Prompt copied with ${chosen.length} ${chosen.length === 1 ? 'note' : 'notes'}`)
    } catch {
      toast.error(COPY_FAILED_COPY)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground" aria-live="polite">
          {chosen.length} of {open.length} selected
        </p>
        <Button variant="ghost" onClick={() => setLeftOut(new Set())}>
          Select all
        </Button>
        <Button
          variant="ghost"

          onClick={() => setLeftOut(new Set(open.map((note) => note.id)))}
        >
          Select none
        </Button>
      </div>

      {groupByApp(open, nameOf).map(([slug, group]) => (
        <fieldset key={slug} className="flex flex-col gap-2">
          <legend className="mb-2 type-caption font-semibold">{nameOf(slug)}</legend>
          {group.map((note) => (
            <label
              key={note.id}
              className="flex cursor-pointer items-start gap-3 rounded-lg bg-card p-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="checkbox"
                checked={!leftOut.has(note.id)}
                onChange={() => toggle(note.id)}
                className="mt-1 size-5 shrink-0 accent-primary"
              />
              <span className="flex min-w-0 flex-col gap-1">
                <KindBadge kind={note.kind} />
                <span className="line-clamp-2">{note.body}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ))}

      <section aria-label="Prompt preview" className="flex flex-col gap-2">
        <h3 className="type-caption font-semibold">Preview</h3>
        <pre className="max-h-64 overflow-auto rounded-lg bg-secondary p-3 text-xs whitespace-pre-wrap">
          {prompt}
        </pre>
      </section>

      <Button onClick={() => void copy()} disabled={chosen.length === 0}>
        Copy prompt
      </Button>
    </div>
  )
}
