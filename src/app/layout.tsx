import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Toaster } from '@/lib/ui/toast'
import './globals.css'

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
  title: 'Deash Superapp',
  description: 'Our household apps in one place',
  manifest: '/manifests/shell',
  icons: { apple: '/icons/shell/180' },
}

const RootLayout = ({ children }: LayoutProps<'/'>) => (
  <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
    <body className="flex min-h-full flex-col">
      {children}
      <Toaster />
    </body>
  </html>
)

export default RootLayout
