import '@/apps/sample/sample.theme.css'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata: Metadata = { title: 'Sample' }

const SampleLayout = ({ children }: LayoutProps<'/sample'>) => (
  <AppTheme slug="sample">
    {children}
    <Link href="/" className="flex min-h-11 items-center justify-center type-caption">
      All apps
    </Link>
  </AppTheme>
)

export default SampleLayout
