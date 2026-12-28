import { appRegistry } from '@/apps/registry'
import { HUB_SLUG } from '@/lib/feedback/feedback-note.entity'
import { HubFeedback } from '../_ui/hub-feedback.component'

// Archived apps stay listed: their old notes still need a name.
const apps = [
  { slug: HUB_SLUG, name: 'Our Hub' },
  ...appRegistry.map(({ slug, name }) => ({ slug, name })),
]

const FeedbackPage = () => <HubFeedback apps={apps} />

export default FeedbackPage
