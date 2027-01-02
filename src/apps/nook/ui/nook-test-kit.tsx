import { render, screen } from '@testing-library/react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { type ReactNode } from 'react'
import { vi } from 'vitest'
import { createMockNookClient, NookStore } from './components/nook-store.component'
import type { NookClient } from './hooks/use-nook-store.hook'

/** The sample library's ids, by what each book is in it. */
const bookId = (at: number) => `00000000-0000-4000-8001-${String(at).padStart(12, '0')}`
export const SAMPLE = {
  reading: bookId(1),
  want: bookId(2),
  finished: bookId(6),
  stopped: bookId(7),
  theirs: bookId(8),
  theirsToo: bookId(9),
  list: '00000000-0000-4000-8004-000000000001',
}

/** The day every screen test happens on: the sample is dated from it. */
export const setSampleDay = () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 5, 15, 12))
}

const createRouter = () => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
})

type NookRenderOptions = {
  start?: 'sample' | 'empty'
  /** Changes to the sample's own use cases, such as one that fails. */
  client?: Partial<NookClient>
  path?: string
}

/** Renders part of Nook on the sample library, with a router that only remembers. */
export const renderNook = async (
  children: ReactNode,
  { start = 'sample', client, path = '/nook' }: NookRenderOptions = {},
) => {
  const router = createRouter()
  const app = { ...createMockNookClient(start), ...client }
  const view = render(
    <AppRouterContext.Provider value={router as never}>
      <PathnameContext.Provider value={path}>
        <NookStore start={start} client={app}>
          {children}
          <p>loaded</p>
        </NookStore>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  )
  await screen.findByText('loaded')
  return { ...view, router, app }
}
