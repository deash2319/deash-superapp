import type { AppManifest } from '@/lib/app-manifest'
import { createAppLinkWidget } from '@/lib/hub-widgets/hub-app-link.widget'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { calendarWidgets } from './calendar'
import { fitnessWidgets } from './fitness'
import { macrosWidgets } from './macros'
import { moneyWidgets } from './money'
import { appRegistry } from './registry'

/** The apps the hub shows: every one that isn't archived or made for a laptop alone. */
export const hubApps: readonly AppManifest[] = appRegistry.filter(
  (app) => app.status !== 'archived' && app.laptop !== 'only',
)

/**
 * What the apps offer the hub's home (ADR-0025). Every app gets a link from its manifest. An app
 * adds more by exporting `<slug>Widgets` from its `index.ts` and spreading it in here.
 */
export const appWidgets: readonly HubWidget[] = [
  ...calendarWidgets,
  ...macrosWidgets,
  ...fitnessWidgets,
  ...moneyWidgets,
  ...hubApps.map(createAppLinkWidget),
]
