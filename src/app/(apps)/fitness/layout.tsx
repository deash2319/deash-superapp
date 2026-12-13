import '@/apps/fitness/fitness.theme.css'
import { fitnessManifest } from '@/apps/fitness'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(fitnessManifest)

const FitnessLayout = ({ children }: LayoutProps<'/fitness'>) => (
  <AppTheme slug="fitness">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default FitnessLayout
