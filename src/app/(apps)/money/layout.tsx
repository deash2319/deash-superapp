import '@/apps/money/money.theme.css'
import { Suspense } from 'react'
import { loadMoneyStart, moneyManifest, MoneyShell } from '@/apps/money'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(moneyManifest)

/**
 * The shell holds the app's data, so it lives here and stays put between screens. It reads the
 * month's overview on the server for the first screen (ADR-0015); without Supabase or the phone's
 * time zone that read gives null and the shell loads from the browser as before.
 */
const MoneyLayout = ({ children }: LayoutProps<'/money'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="money" load={loadMoneyStart}>
      {(initial) => <MoneyShell initial={initial}>{children}</MoneyShell>}
    </AppFrame>
  </Suspense>
)

export default MoneyLayout
