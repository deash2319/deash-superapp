'use client'

import { useState } from 'react'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { lastCardioActivity } from '../../domain/fitness-session.entity'
import type { CardioInput } from '../../domain/fitness-workout.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CardioDone } from './fitness-cardio-done.component'
import { CardioForm } from './fitness-cardio-form.component'

type CardioSheetProps = { open: boolean; onClose: () => void }

/** Log a run, a dance class or other cardio, then see what it burnt. */
export const CardioSheet = ({ open, onClose }: CardioSheetProps) => {
  const { data, ask } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const [loggedId, setLoggedId] = useState<string | null>(null)
  const logged = data.workouts.find((workout) => workout.id === loggedId) ?? null

  const close = () => {
    setLoggedId(null)
    onClose()
  }

  const save = (input: CardioInput) =>
    once(async () => {
      const entry = await ask((app) => app.logCardio(input))
      if (entry) setLoggedId(entry.workoutId)
    })

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={logged ? `${logged.name} logged` : 'Log cardio'}
      description={
        logged ? undefined : 'Calories are worked out for you; you can change them later.'
      }
    >
      {loggedId ? (
        <CardioDone workoutId={loggedId} onDone={close} />
      ) : (
        <CardioForm
          initialActivity={lastCardioActivity(data.cardioEntries, data.workouts) ?? 'run'}
          isBusy={isBusy}
          onSave={(input) => void save(input)}
        />
      )}
    </Sheet>
  )
}
