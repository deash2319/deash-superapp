import '@/apps/macros/macros.theme.css'
import { macrosManifest } from '@/apps/macros'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(macrosManifest)

const MacrosLayout = ({ children }: LayoutProps<'/macros'>) => (
  <AppTheme slug="macros">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default MacrosLayout
