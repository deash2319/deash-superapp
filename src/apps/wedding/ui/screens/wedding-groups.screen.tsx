'use client'

import { WeddingGroupsDesktop } from '../components/wedding-groups-desktop.component'
import { WeddingGroupsPhone } from '../components/wedding-groups-phone.component'
import { useWeddingGroups } from '../hooks/use-wedding-groups.hook'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

/**
 * Guests → Groups: every group with how many people are in it. Add one, rename it, mark it a
 * circle or a role, or delete it; deleting keeps its people on the list (ADR-0019). One hook
 * holds the state, above the choice of layout (ADR-0021).
 */
export const WeddingGroupsScreen = () => {
  const groups = useWeddingGroups()
  return useWeddingIsDesktop() ? (
    <WeddingGroupsDesktop groups={groups} />
  ) : (
    <WeddingGroupsPhone groups={groups} />
  )
}
