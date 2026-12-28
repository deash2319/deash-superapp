import '@/apps/macros/macros.theme.css'
import { Suspense } from 'react'
import { loadMacrosStart, macrosManifest, MacrosShell } from '@/apps/macros'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(macrosManifest)

/**
 * The shell holds the app's data, so it lives here and stays put between screens. It reads your
 * foods and targets on the server for the first screen (ADR-0015); without Supabase or the phone's
 * time zone that read gives null and the shell loads from the browser as before.
 */
const MacrosLayout = ({ children }: LayoutProps<'/macros'>) => (
  <Suspense fallback={<LoadingState />}>
    <AppFrame slug="macros" load={loadMacrosStart}>
      {(initial) => <MacrosShell initial={initial}>{children}</MacrosShell>}
    </AppFrame>
  </Suspense>
)

export default MacrosLayout
