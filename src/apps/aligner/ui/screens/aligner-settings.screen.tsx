'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { AlignerSettingsForm } from '../components/aligner-settings-form.component'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

// The bottom-bar screens a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
  { path: '/aligner/progress', label: 'Progress' },
] as const

/** The treatment's numbers, feedback, and test data controls while the app runs on mock data. */
export const AlignerSettingsScreen = () => {
  const { treatment, run, restart } = useAlignerTreatment()

  const startEmpty = () => {
    if (!window.confirm('Clear the test data and start from setup?')) return
    restart('empty')
  }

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

      <section className="flex flex-col gap-2 rounded-lg border border-dashed p-4">
        <h2 className="type-heading">Test data</h2>
        <p className="type-caption">
          The app runs on sample data in this browser for now. Nothing is saved to the database, and
          a reload starts the sample again.
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            restart('sample')
            toast('Sample data loaded')
          }}
        >
          Reload sample data
        </Button>
        <Button variant="ghost" className="text-destructive" onClick={startEmpty}>
          Start empty
        </Button>
      </section>
    </div>
  )
}
