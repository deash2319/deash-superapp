import '@/apps/aligner/aligner.theme.css'
import { alignerManifest, AlignerShell } from '@/apps/aligner'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(alignerManifest)

/** The shell holds the app's data, so it lives here and stays put between screens. */
const AlignerLayout = ({ children }: LayoutProps<'/aligner'>) => (
  <AppTheme slug="aligner">
    <AlignerShell>{children}</AlignerShell>
  </AppTheme>
)

export default AlignerLayout
