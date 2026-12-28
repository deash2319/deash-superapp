import { render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { useWeddingDinnerPlan } from '../hooks/use-wedding-dinner-plan.hook'
import { WeddingDinnerPhone } from './wedding-dinner-phone.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const Phone = () => <WeddingDinnerPhone plan={useWeddingDinnerPlan()} />

// The phone's behaviour is covered in wedding-dinner.screen.test.tsx, whose tests run unchanged.
it('draws the phone dinner plan from the shared hook, with a Select button and no desktop mark', async () => {
  render(
    <WeddingStore start="sample">
      <Phone />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Dinner plan' })
  expect(screen.getByRole('main')).not.toHaveAttribute('data-desktop')
  expect(screen.getByRole('button', { name: 'Select' })).toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
})
