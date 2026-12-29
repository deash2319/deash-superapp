'use client'

import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingDesktopPage } from './wedding-desktop-page.component'
import {
  FEEDBACK_SCREENS,
  WeddingPlannerForm,
  WeddingSampleData,
} from './wedding-settings-phone.component'

/**
 * Settings on a laptop (ADR-0021): the planner form in one column and Feedback beside it, with
 * the sample-data section under Feedback when it applies.
 */
export const WeddingSettingsDesktop = () => {
  const { data } = useWeddingStore()
  return (
    <WeddingDesktopPage title="Settings">
      <div className="grid grid-cols-2 items-start gap-10">
        <GlassPanel as="section" aria-label="Planner" className="max-w-lg">
          {/* Starts again from the saved values when the sample is reset. */}
          <WeddingPlannerForm key={JSON.stringify(data.settings)} />
        </GlassPanel>
        <div className="flex flex-col gap-8">
          <FeedbackEntry appSlug="wedding" screens={FEEDBACK_SCREENS} />
          <WeddingSampleData />
        </div>
      </div>
    </WeddingDesktopPage>
  )
}
