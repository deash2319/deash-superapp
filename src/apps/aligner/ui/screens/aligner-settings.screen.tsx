'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { Button } from '@/lib/ui/button'
import { AlignerSettingsForm } from '../components/aligner-settings-form.component'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

// The bottom-bar screens a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
  { path: '/aligner/progress', label: 'Progress' },
] as const

/** The treatment's numbers and feedback. */
export const AlignerSettingsScreen = () => {
  const { treatment, run } = useAlignerTreatment()

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="ghost" className="self-start text-(--aligner-link)">
        <Link href="/aligner">
          <ChevronLeftIcon aria-hidden />
          Today
        </Link>
      </Button>
      <h1 className="type-title">Settings</h1>

      <AlignerSettingsForm
        key={`${treatment.currentTray}-${treatment.totalTrays}-${treatment.extraDays}`}
        initial={treatment}
        submitLabel="Save settings"
        onSave={(settings) => run((app) => app.updateTreatment(settings), 'Saved')}
      />

      <FeedbackEntry appSlug="aligner" screens={FEEDBACK_SCREENS} />
    </div>
  )
}
