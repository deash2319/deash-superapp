import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useWeddingGuestList } from '../hooks/use-wedding-guest-list.hook'
import { WeddingGuestsPhone } from './wedding-guests-phone.component'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Phone = () => <WeddingGuestsPhone list={useWeddingGuestList()} />

// The phone's behaviour is covered in wedding-guests.screen.test.tsx, whose tests run unchanged.
it('draws the phone guest list from the shared hook, with no desktop mark', async () => {
  render(
    <WeddingStore start="sample">
      <Phone />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Guest list' })
  expect(screen.getByRole('main')).not.toHaveAttribute('data-desktop')
  expect(screen.getByRole('link', { name: '+ Add guest' })).toHaveAttribute(
    'href',
    '/wedding/guests/new',
  )
})
