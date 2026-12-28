import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'

const HubAppsHeadingBody = () => (
  <h2 className="flex h-full items-end text-lg font-bold lg:text-xl">Our mini apps</h2>
)

/** The line above the app tiles. A widget too, so it can go when the tiles do. */
export const hubAppsHeadingWidget: HubWidget = {
  id: 'hub.apps-heading',
  name: '“Our mini apps” heading',
  description: 'A line of text to put above the app links.',
  group: 'apps',
  sizes: ['full'],
  isStatic: true,
  Body: HubAppsHeadingBody,
}
