import '@/apps/pins/pins.theme.css'
import { Suspense } from 'react'
import { loadPinsStart, pinsManifest, PinsShell } from '@/apps/pins'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(pinsManifest)

/**
 * The shell holds every place, so it lives here and stays put between screens. They are read on
 * the server for the first screen (ADR-0015). The sun and moon are in Settings: the corner belongs
 * to the photo.
 */
const PinsLayout = ({ children }: LayoutProps<'/pins'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="pins" pill="inline" load={loadPinsStart}>
      {(initial) => <PinsShell initial={initial}>{children}</PinsShell>}
    </AppFrame>
  </Suspense>
)

export default PinsLayout
