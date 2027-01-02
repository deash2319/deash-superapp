import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Activity } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer, type ScanDraft } from '../../server/money.container'
import { MoneyStore } from '../components/money-store.component'
import { MoneySavedScanScreen } from './money-saved-scan.screen'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const everyone = ['mock-me', 'mock-partner', 'mock-friend-robin']
const draft: ScanDraft = {
  id: 'scan',
  isNew: true,
  spentOn: '2026-12-12',
  description: 'Steamboat House',
  payer: { kind: 'member', id: 'mock-me' },
  servicePercent: 0,
  gstPercent: 0,
  present: everyone,
  items: [{ id: 'i1', name: 'Steamboat set', amountCents: 4800, had: everyone }],
  newFriends: [],
  seen: null,
}

const setup = async () => {
  const app = createMockMoneyContainer('sample', today)
  await app.saveScan(draft)
  const look = () => app.getOverview({ month: '2026-12', today })
  const open = (scanId = 'scan') => {
    const tree = (
      <MoneyStore
        start="sample"
        today={today}
        actions={{ ...app, getScan: (id) => app.getScan(id), getOverview: look }}
      >
        <MoneySavedScanScreen scanId={scanId} />
      </MoneyStore>
    )
    const shown = (mode: 'visible' | 'hidden') => <Activity mode={mode}>{tree}</Activity>
    const { rerender } = render(shown('visible'))
    return { show: (mode: 'visible' | 'hidden') => rerender(shown(mode)) }
  }
  return { app, look, open }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('scrollTo', vi.fn())
})

describe('MoneySavedScanScreen', () => {
  it('opens the receipt as it was saved, and changes both its parts', async () => {
    const user = userEvent.setup()
    const { look, open } = await setup()
    open()
    const price = await screen.findByLabelText('Item 1 price')
    expect(price).toHaveValue('48.00')
    await user.clear(price)
    await user.type(price, '60')
    await user.click(screen.getByRole('button', { name: 'Next: who had what' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/money/record'))
    const { friends, us } = await look()
    expect(us.expenses.find(({ scanId }) => scanId)).toMatchObject({ otherOwesCents: 2000 })
    const bill = friends.bills.find(({ scanId }) => scanId)
    expect(bill?.shares).toMatchObject([{ friendId: 'mock-friend-robin', owesCents: 2000 }])
  })

  it('shows the newest when the other of you changed it meanwhile', async () => {
    const user = userEvent.setup()
    const { app, open } = await setup()
    open()
    await user.type(await screen.findByLabelText('Where'), ' again')
    await app.saveScan({ ...draft, isNew: false, description: 'Ash’s name for it' })
    await user.click(screen.getByRole('button', { name: 'Next: who had what' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByLabelText('Where')).toHaveValue('Ash’s name for it')
    expect(toast.error).toHaveBeenCalledWith(
      'That changed since you opened it. Check it, then try again.',
    )
    expect(push).not.toHaveBeenCalled()
  })

  it('keeps what you typed when it cannot be read again on coming back', async () => {
    const user = userEvent.setup()
    const { app, open } = await setup()
    const { show } = open()
    await user.type(await screen.findByLabelText('Where'), ' again')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const getScan = vi.spyOn(app, 'getScan').mockRejectedValue(new Error('offline'))
    show('hidden')
    show('visible')
    await waitFor(() => expect(getScan).toHaveBeenCalled())
    expect(screen.getByLabelText('Where')).toHaveValue('Steamboat House again')
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('offers to try again when it cannot be read', async () => {
    const user = userEvent.setup()
    const { app, open } = await setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(app, 'getScan').mockRejectedValueOnce(new Error('offline'))
    open()
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Where')).toHaveValue('Steamboat House')
  })

  it('deletes it once confirmed, with both its parts', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { look, open } = await setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Delete receipt' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/money/record'))
    const { friends, us } = await look()
    expect([...us.expenses, ...friends.bills].some(({ scanId }) => scanId)).toBe(false)
  })

  it('says when it is gone', async () => {
    const { open } = await setup()
    open('another')
    expect(await screen.findByText(/^This receipt is not there any more/)).toBeInTheDocument()
  })
})
