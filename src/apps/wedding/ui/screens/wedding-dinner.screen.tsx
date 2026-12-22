'use client'

import { WeddingDinnerDesktop } from '../components/wedding-dinner-desktop.component'
import { WeddingDinnerPhone } from '../components/wedding-dinner-phone.component'
import { useWeddingDinnerPlan } from '../hooks/use-wedding-dinner-plan.hook'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

export { movedText } from '../hooks/use-wedding-dinner-plan.hook'

/**
 * Sorting everyone invited to the church down to a dinner list that fits the venue (ADR-0019).
 * One hook holds the state, above the choice of layout, so resizing the window keeps filters and
 * selections (ADR-0021).
 */
export const WeddingDinnerScreen = () => {
  const plan = useWeddingDinnerPlan()
  return useWeddingIsDesktop() ? (
    <WeddingDinnerDesktop plan={plan} />
  ) : (
    <WeddingDinnerPhone plan={plan} />
  )
}
