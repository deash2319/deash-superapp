import './shell.theme.css'
import { Albert_Sans, DM_Sans, Fraunces } from 'next/font/google'
import type { ReactNode } from 'react'
import { AppTheme } from '@/lib/ui/app-theme'

const dmSans = DM_Sans({ variable: '--font-dm-sans', subsets: ['latin'] })
const fraunces = Fraunces({ variable: '--font-fraunces', subsets: ['latin'] })
// Glass's font. Not preloaded, so nobody on Classic downloads it.
const albertSans = Albert_Sans({
  variable: '--font-albert-sans',
  subsets: ['latin'],
  preload: false,
})

/** The hub and sign-in screens. Mini-apps sit outside this group and keep their own look. */
const ShellLayout = ({ children }: { children: ReactNode }) => (
  <div
    className={`${dmSans.variable} ${fraunces.variable} ${albertSans.variable} flex flex-1 flex-col`}
  >
    <AppTheme slug="shell">{children}</AppTheme>
  </div>
)

export default ShellLayout
