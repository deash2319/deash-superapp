import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { moneyManifest } from './money.manifest'
import { createMoneyAssistantSource } from './server/money.assistant'
import { moneyCardCheckWidget } from './ui/widgets/money-card-check.widget'

export { moneyManifest }
export const moneyAssistantSource = createMoneyAssistantSource(moneyManifest)
/** What Money offers the hub's home page (ADR-0025). */
export const moneyWidgets: readonly HubWidget[] = [moneyCardCheckWidget]
export { loadMoneyStart } from './server/money.queries'
export { MoneyShell } from './ui/components/money-shell.component'
export { MoneyCardsScreen } from './ui/screens/money-cards.screen'
export { MoneyColoursScreen } from './ui/screens/money-colours.screen'
export { MoneyFriendGroupsScreen } from './ui/screens/money-friend-groups.screen'
export { MoneyFriendScreen } from './ui/screens/money-friend.screen'
export { MoneyFriendsScreen } from './ui/screens/money-friends.screen'
export { MoneyMineScreen } from './ui/screens/money-mine.screen'
export { MoneySettingsScreen } from './ui/screens/money-settings.screen'
export { MoneySplitScreen } from './ui/screens/money-split.screen'
export { MoneySplitsScreen } from './ui/screens/money-splits.screen'
export { MoneyUsScreen } from './ui/screens/money-us.screen'
export { runMoneyCardReminders } from './server/money-card-reminders'
