import type { ReactNode } from 'react'
import type { HealthStart } from '../domain/health-start.entity'
import { HealthStoreProvider } from './components/health-store.component'
import { TEST_NOW } from './health-test-start'

/** Stands in for the form Macros lends. */
const FakeAddFood = ({ day, onClose }: { day: string; onClose: () => void }) => (
  <button type="button" onClick={onClose}>
    Adding food on {day}
  </button>
)

type HealthTestStoreProps = {
  start: HealthStart | null
  load?: () => Promise<HealthStart | null>
  children: ReactNode
}

/** Health's store on made-up numbers and a fixed day, for tests. */
export const HealthTestStore = ({ start, load, children }: HealthTestStoreProps) => (
  <HealthStoreProvider
    initial={start}
    load={load ?? (async () => start)}
    AddFood={FakeAddFood}
    now={TEST_NOW}
  >
    {children}
  </HealthStoreProvider>
)
