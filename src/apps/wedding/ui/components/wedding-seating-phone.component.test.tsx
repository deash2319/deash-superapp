import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useWeddingSeating } from '../hooks/use-wedding-seating.hook'
import { WeddingSeatingPhone } from './wedding-seating-phone.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Phone = () => <WeddingSeatingPhone seating={useWeddingSeating()} />

// The phone's behaviour is covered in wedding-seating.screen.test.tsx, whose tests run unchanged.
it('draws the phone seating from the shared hook, with edit links and no desktop mark', async () => {
  render(
    <WeddingStore start="sample">
      <Phone />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Seating' })
  expect(screen.getByRole('main')).not.toHaveAttribute('data-desktop')
  expect(screen.getByRole('link', { name: 'Edit Table 3' })).toHaveAttribute(
    'href',
    '/wedding/seating/table-3',
  )
})
