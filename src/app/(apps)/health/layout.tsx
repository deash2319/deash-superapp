import '@/apps/health/health.theme.css'
import { Suspense } from 'react'
import { healthManifest, HealthShell } from '@/apps/health'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(healthManifest)

const noFirstScreen = async () => null

/** Health's look and its width check. Each group of pages below loads its own data (ADR-0028). */
const HealthLayout = ({ children }: LayoutProps<'/health'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="health" pill="inline" load={noFirstScreen}>
      {() => <HealthShell pages={healthManifest.tabs}>{children}</HealthShell>}
    </AppFrame>
  </Suspense>
)

export default HealthLayout
