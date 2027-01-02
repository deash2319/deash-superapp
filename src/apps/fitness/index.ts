import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { fitnessManifest } from './fitness.manifest'
import { createFitnessAssistantSource } from './server/fitness.assistant'
import { fitnessWeekWidget } from './ui/widgets/fitness-week.widget'

export { fitnessManifest }
export const fitnessAssistantSource = createFitnessAssistantSource(fitnessManifest)
/** What Fitness offers the hub's home page (ADR-0025). */
export const fitnessWidgets: readonly HubWidget[] = [fitnessWeekWidget]
export type { LoadFriendFood } from './server/fitness-friend-card.queries'
export { answerFriendApp, getSignedInFriends } from './server/fitness-friend.container'
export { loadFriendsStart } from './server/fitness-friend.queries'
export { loadTrainingSummary } from './server/fitness-summary.queries'
export { loadFitnessStart } from './server/fitness.queries'
export { runFitnessRestAlerts } from './server/fitness.rest-alerts'
export { FitnessFrame } from './ui/components/fitness-frame.component'
export { FitnessShell } from './ui/components/fitness-shell.component'
export { FitnessBodyDesktopScreen } from './ui/screens/fitness-body-desktop.screen'
export { FitnessFriendsDesktopScreen } from './ui/screens/fitness-friends-desktop.screen'
export { FitnessFriendsScreen } from './ui/screens/fitness-friends.screen'
export { FitnessHillsScreen } from './ui/screens/fitness-hills.screen'
export { FitnessHistoryScreen } from './ui/screens/fitness-history.screen'
export { FitnessMeScreen } from './ui/screens/fitness-me.screen'
export { FitnessPlanDesktopScreen } from './ui/screens/fitness-plan-desktop.screen'
export { FitnessPlanScreen } from './ui/screens/fitness-plan.screen'
export { FitnessTodayScreen } from './ui/screens/fitness-today.screen'
