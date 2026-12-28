'use client'

import { AngryIcon, FrownIcon, LaughIcon, MehIcon, SmileIcon, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import { MOOD_LABELS, MOODS, type Mood, type MoodError } from '@/lib/moods/mood.entity'
import type { MoodsToday } from '@/lib/moods/mood.queries'
import type { Result } from '@/lib/result'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'

const FACES: Record<Mood, LucideIcon> = {
  1: AngryIcon,
  2: FrownIcon,
  3: MehIcon,
  4: SmileIcon,
  5: LaughIcon,
}

type HubMoodProps = MoodsToday & { save: (mood: Mood | null) => Promise<Result<null, MoodError>> }

/** Five faces to tap for today, and the other person's under them. Tap yours again to clear it. */
export const HubMood = ({ own, other, save }: HubMoodProps) => {
  const [mood, setMood] = useState(own)
  // Set on another device, and read again here.
  const [seen, setSeen] = useState(own)
  if (own !== seen) {
    setSeen(own)
    setMood(own)
  }
  const { isBusy, once } = useOneAtATime()

  const pick = (face: Mood) =>
    once(async () => {
      const before = mood
      const next = face === mood ? null : face
      setMood(next)
      const result = await save(next).catch(() => null)
      if (result?.ok) return
      setMood(before)
      toast.error("Couldn't save that. Try again.")
    })

  const OtherFace = other?.mood ? FACES[other.mood] : null
  return (
    <HubWidgetCard title="How are you today?">
      <div role="group" aria-label="How are you today?" className="mt-3 flex gap-1.5">
        {MOODS.map((face) => {
          const Face = FACES[face]
          return (
            <button
              key={face}
              type="button"
              aria-label={MOOD_LABELS[face]}
              title={MOOD_LABELS[face]}
              aria-pressed={mood === face}
              aria-disabled={isBusy}
              onClick={() => void pick(face)}
              className="grid h-12 min-w-0 flex-1 place-items-center rounded-xl bg-(--hub-muted)/15 outline-none focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              <Face aria-hidden className="size-6" />
            </button>
          )
        })}
      </div>
      <p className="mt-auto flex min-h-9 items-center gap-1.5 pt-3 text-sm text-(--hub-muted)">
        {other &&
          (other.mood && OtherFace ? (
            <>
              <OtherFace aria-hidden className="size-5 text-(--hub-ink)" />
              {other.name}: {MOOD_LABELS[other.mood].toLowerCase()}
            </>
          ) : (
            `${other.name} hasn't said yet`
          ))}
      </p>
    </HubWidgetCard>
  )
}
