'use client'

import { ChevronLeftIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { TREATMENT_DEFAULTS } from '../../domain/aligner.constants'
import { AlignerSettingsForm } from '../components/aligner-settings-form.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'

/** First open: the treatment's starting numbers. */
export const AlignerSetupScreen = () => {
  const { run, shared, setView } = useAlignerStore()
  const now = useAlignerNow()

  return (
    <section className="flex flex-col gap-6">
      {shared && (
        <Button
          variant="ghost"
          className="self-start text-(--aligner-link)"
          onClick={() => setView('choose')}
        >
          <ChevronLeftIcon aria-hidden />
          Back
        </Button>
      )}
      <header>
        <h1 className="type-title">Set up Aligner Tracker</h1>
        <p className="type-caption">Add where your treatment is now. You can change it later.</p>
      </header>
      <AlignerSettingsForm
        initial={{ ...TREATMENT_DEFAULTS, startedAt: now, trayStartedAt: now, currentTray: 1 }}
        submitLabel="Start tracking"
        onSave={(settings) => run((app) => app.startTreatment(settings))}
      />
    </section>
  )
}
