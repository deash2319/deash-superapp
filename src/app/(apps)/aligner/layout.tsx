import '@/apps/aligner/aligner.theme.css'
import { alignerManifest } from '@/apps/aligner'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(alignerManifest)

const AlignerLayout = ({ children }: LayoutProps<'/aligner'>) => (
  <AppTheme slug="aligner">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default AlignerLayout
