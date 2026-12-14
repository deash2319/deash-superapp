import '@/apps/wedding/wedding.theme.css'
import { Cormorant_Garamond, DM_Sans } from 'next/font/google'
import { weddingManifest, WeddingShell } from '@/apps/wedding'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(weddingManifest)

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-wedding-display',
})
const body = DM_Sans({ subsets: ['latin'], variable: '--font-wedding-body' })

/** The shell holds the tab bar, so it lives here and stays put between screens. */
const WeddingLayout = ({ children }: LayoutProps<'/wedding'>) => (
  <div className={`${display.variable} ${body.variable} flex flex-1 flex-col`}>
    <AppTheme slug="wedding">
      <WeddingShell>{children}</WeddingShell>
    </AppTheme>
  </div>
)

export default WeddingLayout
