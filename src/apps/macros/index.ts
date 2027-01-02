import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { macrosManifest } from './macros.manifest'
import { createMacrosAssistantSource } from './server/macros.assistant'
import { macrosCaloriesLeftWidget } from './ui/widgets/macros-calories-left.widget'
import { macrosWeekWidget } from './ui/widgets/macros-week.widget'

export { macrosManifest }
export const macrosAssistantSource = createMacrosAssistantSource(macrosManifest)
/** What Macros offers the hub's home page (ADR-0025). */
export const macrosWidgets: readonly HubWidget[] = [macrosCaloriesLeftWidget, macrosWeekWidget]
export { loadFoodDay } from './server/macros-friend-day.queries'
export { loadFoodHistories } from './server/macros-history.queries'
export { markDayAction } from './server/macros.actions'
export { loadMacrosStart } from './server/macros.queries'
export { MacrosAddFood } from './ui/components/macros-add-food.component'
export { MacrosShell } from './ui/components/macros-shell.component'
export { MacrosPhotosScreen } from './ui/screens/macros-photos.screen'
export { MacrosSettingsScreen } from './ui/screens/macros-settings.screen'
export { MacrosTrailScreen } from './ui/screens/macros-trail.screen'
export { MacrosTodayScreen } from './ui/screens/macros-today.screen'
export { MacrosWeekScreen } from './ui/screens/macros-week.screen'
