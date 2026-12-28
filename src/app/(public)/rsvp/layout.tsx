import '@/apps/wedding/wedding.theme.css'
import type { Metadata } from 'next'
import { Cormorant_Garamond, DM_Sans } from 'next/font/google'

// Not an installable app and not for search engines: guests arrive by their own link.
export const metadata: Metadata = {
  title: 'Deon & Ash',
  robots: { index: false, follow: false },
}

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-wedding-display',
})
const body = DM_Sans({ subsets: ['latin'], variable: '--font-wedding-body' })

/** The wedding guest page, outside the planner and without sign-in (ADR-0018). */
const RsvpLayout = ({ children }: LayoutProps<'/rsvp'>) => (
  <div
    data-app="wedding"
    className={`${display.variable} ${body.variable} flex flex-1 flex-col bg-background text-foreground`}
  >
    {children}
  </div>
)

export default RsvpLayout
