'use client'

import { PersonSwitch, type SwitchPerson } from '@/lib/ui/person-switch'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'

/** The other wearer's name on the switch, or "Them" when they have no name in the app. */
export const otherWearerLabel = (wearerName: string | null) => wearerName ?? 'Them'

/**
 * Switches between your treatment and the other wearer's, which is view only. Hidden when
 * nobody else in the household has a treatment.
 */
export const AlignerPersonSwitch = () => {
  const { shared, view, setView, hasOwnTreatment } = useAlignerStore()
  if (!shared) return null
  const people: SwitchPerson[] = [
    { id: 'own', label: 'You' },
    { id: 'shared', label: otherWearerLabel(shared.wearerName) },
  ]
  // With no treatment of your own, "You" goes back to the choice of starting one.
  const showOwn = () => setView(hasOwnTreatment ? 'own' : 'choose')
  return (
    <PersonSwitch
      label="Whose tracker"
      people={people}
      value={view === 'shared' ? 'shared' : 'own'}
      onChange={(id) => (id === 'shared' ? setView('shared') : showOwn())}
      className="mb-4"
    />
  )
}
