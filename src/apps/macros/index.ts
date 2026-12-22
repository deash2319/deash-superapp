import { macrosManifest } from './macros.manifest'
import { createMacrosAssistantSource } from './server/macros.assistant'

export { macrosManifest }
export const macrosAssistantSource = createMacrosAssistantSource(macrosManifest)
export { loadMacrosStart } from './server/macros.queries'
export { MacrosShell } from './ui/components/macros-shell.component'
export { MacrosPhotosScreen } from './ui/screens/macros-photos.screen'
export { MacrosSettingsScreen } from './ui/screens/macros-settings.screen'
export { MacrosTodayScreen } from './ui/screens/macros-today.screen'
export { MacrosWeekScreen } from './ui/screens/macros-week.screen'
