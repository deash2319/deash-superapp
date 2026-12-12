import '@/apps/sample/sample.theme.css'
import { sampleManifest } from '@/apps/sample'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(sampleManifest)

const SampleLayout = ({ children }: LayoutProps<'/sample'>) => (
  <AppTheme slug="sample">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default SampleLayout
