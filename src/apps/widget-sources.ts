import type { AppManifest } from '@/lib/app-manifest'
import { createAppLinkWidget } from '@/lib/hub-widgets/hub-app-link.widget'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { appRegistry } from './registry'

/** The apps the hub shows: every one that isn't archived. */
export const hubApps: readonly AppManifest[] = appRegistry.filter(
  (app) => app.status !== 'archived',
)

/**
 * What the apps offer the hub's home (ADR-0025). Every app gets a link from its manifest. An app
 * adds more by exporting `<slug>Widgets` from its `index.ts` and spreading it in here.
 */
export const appWidgets: readonly HubWidget[] = [...hubApps.map(createAppLinkWidget)]
