import '@/apps/nook/nook.theme.css'
import { Hanken_Grotesk, Newsreader } from 'next/font/google'
import { Suspense } from 'react'
import { loadNookStart, nookManifest, NookShell } from '@/apps/nook'
import { appMetadata } from '@/lib/app-metadata'
import { AppFrame } from '@/lib/ui/app-frame'
import { LoadingState } from '@/lib/ui/states'

export const metadata = appMetadata(nookManifest)

const serif = Newsreader({ subsets: ['latin'], axes: ['opsz'], variable: '--font-nook-serif' })
const sans = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-nook-sans' })

/**
 * The shell holds both libraries, so it lives here and stays put between screens. They are read on
 * the server for the first screen (ADR-0015); without Supabase that gives null, and the shell
 * opens on a made-up library.
 */
const NookLayout = ({ children }: LayoutProps<'/nook'>) => (
  <div className={`${serif.variable} ${sans.variable} flex flex-1 flex-col`}>
    <Suspense fallback={<LoadingState />}>
      <AppFrame slug="nook" load={loadNookStart}>
        {(initial) => <NookShell initial={initial}>{children}</NookShell>}
      </AppFrame>
    </Suspense>
  </div>
)

export default NookLayout
