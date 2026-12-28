import { appWidgets } from '@/apps/widget-sources'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { hubAppsHeadingWidget } from './hub-apps-heading.widget'
import { hubAskWidget } from './hub-ask.widget'

/** Everything the home page can show: the hub's own widgets, then what the apps offer. */
export const hubWidgets: readonly HubWidget[] = [hubAskWidget, hubAppsHeadingWidget, ...appWidgets]
