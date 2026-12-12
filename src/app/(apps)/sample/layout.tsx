import '@/apps/sample/sample.theme.css'
import Link from 'next/link'
import { sampleManifest } from '@/apps/sample'
import { appMetadata } from '@/lib/app-metadata'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(sampleManifest)

const SampleLayout = ({ children }: LayoutProps<'/sample'>) => (
  <AppTheme slug="sample">
    {children}
    <Link href="/" className="flex min-h-11 items-center justify-center type-caption">
      All apps
    </Link>
  </AppTheme>
)

export default SampleLayout
