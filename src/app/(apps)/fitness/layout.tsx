import '@/apps/fitness/fitness.theme.css'
import { Suspense } from 'react'
import { fitnessManifest, FitnessShell, loadFitnessStart } from '@/apps/fitness'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(fitnessManifest)

/**
 * The shell holds the app's data, so it lives here and stays put between screens. It reads your
 * training on the server for the first screen (ADR-0015); signed out, that read gives null and
 * the shell loads from the browser as before.
 */
const FitnessLayout = ({ children }: LayoutProps<'/fitness'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="fitness" load={loadFitnessStart}>
      {(initial) => <FitnessShell initial={initial}>{children}</FitnessShell>}
    </AppFrame>
  </Suspense>
)

export default FitnessLayout
