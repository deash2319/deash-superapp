'use client'

import { EyeIcon, SparklesIcon, type LucideIcon } from 'lucide-react'
import { Card } from '@/lib/ui/card'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'

/** "Ash's progress", or "their progress" when the other wearer has no name in the app. */
export const sharedProgressLabel = (wearerName: string | null) =>
  wearerName ? `${wearerName}'s progress` : 'their progress'

type ChoiceCardProps = {
  Icon: LucideIcon
  title: string
  caption: string
  onChoose: () => void
}

const ChoiceCard = ({ Icon, title, caption, onChoose }: ChoiceCardProps) => (
  <Card
    as="button"
    type="button"
    onClick={onChoose}
    className="flex items-center gap-4 border p-4 text-left active:bg-accent"
  >
    <span
      aria-hidden
      className="flex size-14 shrink-0 items-center justify-center rounded-full bg-(--aligner-highlight-soft) text-(--aligner-highlight-text)"
    >
      <Icon className="size-7" />
    </span>
    <span className="flex min-w-0 flex-col">
      <span className="font-bold">{title}</span>
      <span className="type-caption">{caption}</span>
    </span>
  </Card>
)

/**
 * With no treatment of your own while someone in the household has one: start your own, or
 * look at theirs without being able to change it.
 */
export const AlignerChooseScreen = () => {
  const { shared, setView } = useAlignerStore()
  const label = sharedProgressLabel(shared?.wearerName ?? null)

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="type-title">Aligner Tracker</h1>
        <p className="type-caption">You have no treatment here yet.</p>
      </header>
      <div className="flex flex-col gap-3">
        <ChoiceCard
          Icon={SparklesIcon}
          title="Start your own"
          caption="Set up tracking for your own aligners."
          onChoose={() => setView('setup')}
        />
        {shared && (
          <ChoiceCard
            Icon={EyeIcon}
            title={`View ${label}`}
            caption="See trays, wear time and photos. View only, so nothing can be changed."
            onChoose={() => setView('shared')}
          />
        )}
      </div>
    </section>
  )
}
