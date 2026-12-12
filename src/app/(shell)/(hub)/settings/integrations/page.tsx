import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { ListRow } from '@/lib/ui/list-row'

// Fixed for now: none of these is built, so there is nothing to switch on yet.
const INTEGRATIONS = [
  { title: 'AI', subtitle: 'Food photo to calories. Phase 1' },
  { title: 'Telegram', subtitle: 'Quick capture into Inbox. Later phase' },
  { title: 'Calendar feed', subtitle: 'Later phase' },
] as const

const IntegrationsPage = () => (
  <div className="flex w-full max-w-lg flex-col px-1 pt-8 lg:px-10 lg:pt-12">
    <Link href="/settings" className="flex min-h-11 items-center gap-1 px-3 type-caption">
      <ChevronLeftIcon aria-hidden className="size-4" />
      Settings
    </Link>
    <h1 className="hub-serif mb-4 px-4 text-3xl font-semibold">Integrations</h1>
    <ul className="divide-y">
      {INTEGRATIONS.map(({ title, subtitle }) => (
        <li key={title}>
          <ListRow
            title={title}
            subtitle={subtitle}
            trailing={<span className="type-caption">Off</span>}
          />
        </li>
      ))}
    </ul>
    <p className="p-4 type-caption">Keys are never typed or shown here.</p>
  </div>
)

export default IntegrationsPage
