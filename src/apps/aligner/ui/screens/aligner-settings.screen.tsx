'use client'

import { alignerChanges } from '../../server/aligner.container'
import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { PushEntry } from '@/lib/push/push-entry'
import { ThemeEntry } from '@/lib/theme/theme-entry'
import { Button } from '@/lib/ui/button'
import { sendTestReminder } from '../../server/aligner.actions'
import { AlignerSettingsForm } from '../components/aligner-settings-form.component'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

// The bottom-bar screens a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
  { path: '/aligner/progress', label: 'Progress' },
] as const

/** The treatment's numbers, light or dark, phone reminders and feedback. */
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
        onSave={(settings) =>
          run(
            (app) => app.updateTreatment(settings),
            'Saved',
            alignerChanges.updateTreatment(settings),
          )
        }
      />

      <ThemeEntry />

      <PushEntry
        appSlug="aligner"
        description="Get a buzz on this phone when the aligners have been out for 30 minutes, and again at an hour."
        onSendTest={sendTestReminder}
      />

      <FeedbackEntry appSlug="aligner" screens={FEEDBACK_SCREENS} />
    </div>
  )
}
