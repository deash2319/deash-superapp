import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createMockMoneyCardsContainer } from '../../server/money-cards.container'
import { moneyCardCheckWidget } from './money-card-check.widget'

const db = vi.hoisted(() => ({ getViewer: vi.fn(), getHubContext: vi.fn(), container: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: db.getViewer }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: db.getHubContext }))
vi.mock('../../server/money-cards.container', async (importActual) => ({
  ...(await importActual<object>()),
  createSupabaseMoneyCardsContainer: db.container,
}))

const people = { me: { id: 'me', name: 'Sam' }, partner: { id: 'them', name: 'Alex' } }

beforeEach(() => {
  db.getViewer.mockResolvedValue({
    ok: true,
    value: { client: {}, householdId: 'h1', userId: 'me' },
  })
  db.getHubContext.mockResolvedValue({ members: [{ id: 'me' }, { id: 'them', name: 'Alex' }] })
  db.container.mockReturnValue(
    createMockMoneyCardsContainer(people, new Date('2026-12-28T00:00:00Z')),
  )
})

it('names each card by whose it is, yours first', async () => {
  render(await moneyCardCheckWidget.Body())
  await userEvent.type(screen.getByRole('textbox'), '5812')
  const rows = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(rows[0]).toMatch(/^Your /)
  expect(rows.at(-1)).toMatch(/^Alex's /)
})

it('fails as a whole when nobody is signed in, for the page to say so', async () => {
  db.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
  await expect(moneyCardCheckWidget.Body()).rejects.toThrow('signed-out')
})
