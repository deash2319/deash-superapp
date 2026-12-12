'use client'

import { TREATMENT_DEFAULTS } from '../../domain/aligner.constants'
import { Button } from '@/lib/ui/button'
import { createAlignerMocks } from '../aligner-mock.constants'
import { AlignerSettingsForm } from '../components/aligner-settings-form.component'
import { readNow, useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'

/** First open: the treatment's starting numbers, or sample data to look around with. */
export const AlignerSetupScreen = () => {
  const { dispatch } = useAlignerStore()
  const now = useAlignerNow()

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="type-title">Set up Aligner Tracker</h1>
        <p className="type-caption">Add where your treatment is now. You can change it later.</p>
      </header>
      <AlignerSettingsForm
        initial={{ ...TREATMENT_DEFAULTS, startedAt: now, trayStartedAt: now, currentTray: 1 }}
        submitLabel="Start tracking"
        onSave={(settings) => dispatch({ type: 'startTreatment', settings })}
      />
      <Button
        variant="ghost"
        onClick={() => dispatch({ type: 'replaceAll', data: createAlignerMocks(readNow()) })}
      >
        Load sample data instead
      </Button>
    </section>
  )
}
