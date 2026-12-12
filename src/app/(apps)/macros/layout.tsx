import '@/apps/macros/macros.theme.css'
import { macrosManifest, MacrosShell } from '@/apps/macros'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(macrosManifest)

/** The shell holds the app's data, so it lives here and stays put between screens. */
const MacrosLayout = ({ children }: LayoutProps<'/macros'>) => (
  <AppTheme slug="macros">
    <MacrosShell>{children}</MacrosShell>
  </AppTheme>
)

export default MacrosLayout
