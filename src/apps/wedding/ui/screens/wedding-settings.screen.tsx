import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { WeddingPageHeader } from '../components/wedding-page-header.component'

// The screens a feedback note can be about: the six tabs and Settings itself.
const FEEDBACK_SCREENS = [
  { path: '/wedding', label: 'Home' },
  { path: '/wedding/guests', label: 'Guests' },
  { path: '/wedding/seating', label: 'Seating' },
  { path: '/wedding/expenses', label: 'Expenses' },
  { path: '/wedding/vendors', label: 'Vendors' },
  { path: '/wedding/todo', label: 'To-do' },
  { path: '/wedding/settings', label: 'Settings' },
] as const

/** Wedding settings and the shared Feedback section, which feeds Our Hub's Feedback tab. */
export const WeddingSettingsScreen = () => (
  <main className="flex flex-1 flex-col gap-6">
    <WeddingPageHeader kicker="Our wedding" title="Settings" />
    <div className="px-6">
      <FeedbackEntry appSlug="wedding" screens={FEEDBACK_SCREENS} />
    </div>
  </main>
)
