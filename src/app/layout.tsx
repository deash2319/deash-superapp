import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { appRegistry } from '@/apps/registry'
import { GlassScene } from '@/lib/glass/glass-scene'
import { hubLookBootScript } from '@/lib/hub-prefs/hub-look-browser'
import { hubScreenBootScript } from '@/lib/hub-prefs/hub-screen-browser'
import { themeBootScript } from '@/lib/theme/theme-browser'
import { timeZoneBootScript } from '@/lib/time-zone/time-zone-browser'
import { Toaster } from '@/lib/ui/toast'
import './globals.css'
import '@/lib/glass/glass.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

// `cover` lets the app draw under the notch; safe-area padding then keeps content clear of it.
export const viewport: Viewport = { viewportFit: 'cover' }

export const metadata: Metadata = {
  title: 'Our Hub',
  description: 'Our household apps in one place',
  manifest: '/manifests/shell',
  icons: { apple: '/icons/shell/180' },
}

// Applies this browser's copy of the look, so Glass never shows Classic first (ADR-0025).
const HUB_LOOK_BOOT = hubLookBootScript()

// Applies this phone's light/dark choice for the app being opened before the first paint (ADR-0012).
// After the look, because Glass has one choice for every app (ADR-0026).
const THEME_BOOT = themeBootScript(appRegistry.map((app) => app.slug))

// Saves whether this is a laptop or a phone, so the server sends that screen's widgets.
const HUB_SCREEN_BOOT = hubScreenBootScript()

// Saves the phone's time zone in a cookie, so the server can work out "today" (ADR-0015).
const TIME_ZONE_BOOT = timeZoneBootScript()

// suppressHydrationWarning: the boot scripts set data-theme and data-hub-* on <html> before React hydrates it.
const RootLayout = ({ children }: LayoutProps<'/'>) => (
  <html
    lang="en"
    className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    suppressHydrationWarning
  >
    <head>
      <script dangerouslySetInnerHTML={{ __html: HUB_LOOK_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: HUB_SCREEN_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: TIME_ZONE_BOOT }} />
    </head>
    <body className="flex min-h-full flex-col">
      <GlassScene />
      {children}
      <Toaster />
    </body>
  </html>
)

export default RootLayout
