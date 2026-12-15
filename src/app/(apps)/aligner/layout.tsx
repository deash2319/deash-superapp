import '@/apps/aligner/aligner.theme.css'
import { Suspense } from 'react'
import { alignerManifest, AlignerShell, loadAlignerStart } from '@/apps/aligner'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(alignerManifest)

/**
 * The shell holds the app's data, so it lives here and stays put between screens. The first
 * screen's data is read here on the server (ADR-0015) and comes with the page.
 */
const AlignerLayout = ({ children }: LayoutProps<'/aligner'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="aligner" load={loadAlignerStart}>
      {(initial) => <AlignerShell initial={initial}>{children}</AlignerShell>}
    </AppFrame>
  </Suspense>
)

export default AlignerLayout
