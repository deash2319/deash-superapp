import '@/apps/wedding/wedding.theme.css'
import { Cormorant_Garamond, DM_Sans } from 'next/font/google'
import { Suspense } from 'react'
import { loadWeddingStart, weddingManifest, WeddingShell } from '@/apps/wedding'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(weddingManifest)

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-wedding-display',
})
const body = DM_Sans({ subsets: ['latin'], variable: '--font-wedding-body' })

/**
 * The shell holds the tab bar, so it lives here and stays put between screens. It reads the
 * household planner on the server for the first screen (ADR-0015); without Supabase, or with
 * nobody signed in, that read gives null and the shell loads from the browser as before.
 */
const WeddingLayout = ({ children }: LayoutProps<'/wedding'>) => (
  <div className={`${display.variable} ${body.variable} flex flex-1 flex-col`}>
    <Suspense fallback={<LoadingState />}>
      <AppFrame slug="wedding" load={loadWeddingStart}>
        {(initial) => <WeddingShell initial={initial}>{children}</WeddingShell>}
      </AppFrame>
    </Suspense>
  </div>
)

export default WeddingLayout
