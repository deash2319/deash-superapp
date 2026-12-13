import '@/apps/money/money.theme.css'
import { moneyManifest } from '@/apps/money'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(moneyManifest)

const MoneyLayout = ({ children }: LayoutProps<'/money'>) => (
  <AppTheme slug="money">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default MoneyLayout
