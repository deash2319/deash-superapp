import 'server-only'
import type { ReactNode } from 'react'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import { AppTheme } from './app-theme'

type AppFrameProps<T> = {
  slug: string
  /** The app's first screen (`load<Slug>Start`), or null to load from the browser as before. */
  load: () => Promise<T | null>
  children: (initial: T | null) => ReactNode
}

/**
 * Wraps an app in its layout (ADR-0015): reads the hub context and the app's first screen on the
 * server, together, and hands both down, so the app shows its data in the first response. A
 * failed load gives null, so the app falls back to loading from the browser and its own error state.
 */
export const AppFrame = async <T,>({ slug, load, children }: AppFrameProps<T>) => {
  const [hub, initial] = await Promise.all([
    getHubContext(),
    load().catch((error: unknown) => {
      console.error(`${slug}: first load failed`, error instanceof Error ? error.message : error)
      return null
    }),
  ])
  return (
    <HubContextProvider value={hub}>
      <AppTheme slug={slug} initialChoice={hub ? (hub.themes[slug] ?? null) : undefined}>
        {children(initial)}
      </AppTheme>
    </HubContextProvider>
  )
}
