import '@/apps/fitness/fitness.theme.css'
import { fitnessManifest, FitnessShell } from '@/apps/fitness'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(fitnessManifest)

/** The shell holds the app's data, so it lives here and stays put between screens. */
const FitnessLayout = ({ children }: LayoutProps<'/fitness'>) => (
  <AppTheme slug="fitness">
    <FitnessShell>{children}</FitnessShell>
  </AppTheme>
)

export default FitnessLayout
