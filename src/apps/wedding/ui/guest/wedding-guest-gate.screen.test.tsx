import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { enterCode } from '../../server/wedding-guest.actions'
import { WeddingGuestGateScreen } from './wedding-guest-gate.screen'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('../../server/wedding-guest.actions', () => ({ enterCode: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

const typeCode = (code: string) => {
  fireEvent.change(screen.getByLabelText('Your code'), { target: { value: code } })
  fireEvent.click(screen.getByRole('button', { name: 'Open my page' }))
}

it('gate shows only the code box before a code is entered', () => {
  render(<WeddingGuestGateScreen />)
  expect(screen.getByLabelText('Your code')).toBeInTheDocument()
  expect(screen.queryByText(/RSVP|church|dinner/i)).not.toBeInTheDocument()
})

it('opens the page for a right code', async () => {
  vi.mocked(enterCode).mockResolvedValue({ ok: true, value: undefined })
  render(<WeddingGuestGateScreen />)
  typeCode('TestFamily1')
  await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled())
  expect(vi.mocked(enterCode).mock.calls[0]?.[0].get('code')).toBe('TestFamily1')
})

it('says so for a wrong code', async () => {
  vi.mocked(enterCode).mockResolvedValue({ ok: false, error: 'wrong-code' })
  render(<WeddingGuestGateScreen />)
  typeCode('nope')
  expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t find that code.')
  expect(router.refresh).not.toHaveBeenCalled()
})

it('gate shows "Too many tries — wait a few minutes" on rate-limited', async () => {
  vi.mocked(enterCode).mockResolvedValue({ ok: false, error: 'rate-limited' })
  render(<WeddingGuestGateScreen />)
  typeCode('nope')
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many tries — wait a few minutes')
})
