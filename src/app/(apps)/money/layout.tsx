import '@/apps/money/money.theme.css'
import { moneyManifest, MoneyShell } from '@/apps/money'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(moneyManifest)

/** The shell holds the app's data, so it lives here and stays put between screens. */
const MoneyLayout = ({ children }: LayoutProps<'/money'>) => (
  <AppTheme slug="money">
    <MoneyShell>{children}</MoneyShell>
  </AppTheme>
)

export default MoneyLayout
