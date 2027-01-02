import { render, screen } from '@testing-library/react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import {
  PathnameContext,
  SearchParamsContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { type ReactNode } from 'react'
import { vi } from 'vitest'
import { createMockPinsClient, PinsStore } from './components/pins-store.component'
import type { PinsClient } from './hooks/use-pins-store.hook'

/** The sample's places, by what each is in it. */
const placeId = (at: number) => `00000000-0000-4000-8001-${String(at).padStart(12, '0')}`
export const SAMPLE = {
  cafe: placeId(1),
  bakery: placeId(2),
  restaurant: placeId(3),
  bar: placeId(4),
  trail: placeId(5),
  museum: placeId(6),
  seoul: placeId(7),
  waiting: placeId(8),
  waitingToo: placeId(9),
}

/** The day every screen test happens on, a Tuesday at noon: the sample is dated from it. */
export const setSampleDay = () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 5, 15, 12))
}

type PinsRenderOptions = {
  start?: 'sample' | 'empty'
  /** Changes to the sample's own use cases, such as one that fails. */
  client?: Partial<PinsClient>
  path?: string
  search?: string
}

/** Renders part of Places on the sample, with a router that only remembers. */
export const renderPins = async (
  children: ReactNode,
  { start = 'sample', client, path = '/pins', search = '' }: PinsRenderOptions = {},
) => {
  const router = {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }
  const app = { ...createMockPinsClient(start), ...client }
  const view = render(
    <AppRouterContext.Provider value={router as never}>
      <PathnameContext.Provider value={path}>
        <SearchParamsContext.Provider value={new URLSearchParams(search)}>
          <PinsStore start={start} client={app}>
            {children}
            <p>loaded</p>
          </PinsStore>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  )
  await screen.findByText('loaded')
  return { ...view, router, app }
}
