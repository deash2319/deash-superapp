import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useWeddingGroups } from '../hooks/use-wedding-groups.hook'
import { WeddingGroupsPhone } from './wedding-groups-phone.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Phone = () => <WeddingGroupsPhone groups={useWeddingGroups()} />

// The phone's behaviour is covered in wedding-groups.screen.test.tsx, whose tests run unchanged.
it('draws the phone groups list from the shared hook, with no desktop mark', async () => {
  render(
    <WeddingStore start="sample">
      <Phone />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Groups' })
  expect(screen.getByRole('main')).not.toHaveAttribute('data-desktop')
  expect(screen.getByRole('list', { name: 'Groups' })).toBeInTheDocument()
})
