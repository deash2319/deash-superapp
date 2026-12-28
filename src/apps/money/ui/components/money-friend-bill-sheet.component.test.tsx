import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockMoneyContainer, createMoneyMocks } from '../../server/money.container'
import {
  friendFormOf,
  MoneyFriendBillSheet,
  type FriendBillSheetTarget,
} from './money-friend-bill-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const hotpot = createMoneyMocks(today).friendBills[0]

const openSheet = async (target: FriendBillSheetTarget) => {
  const app = createMockMoneyContainer('sample', today)
  const save = vi.spyOn(app, 'saveFriendBill')
  const remove = vi.spyOn(app, 'deleteFriendBill')
  const onClose = vi.fn()
  const actions = {
    ...app,
    getOverview: ({ month }: { month: string }) => app.getOverview({ month, today }),
  }
  render(
    <MoneyStore start="sample" today={today} actions={actions}>
      <MoneyFriendBillSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return { save, remove, onClose, sheet: within(await screen.findByRole('dialog')) }
}

describe('MoneyFriendBillSheet', () => {
  it('logs an amount to collect from two people, one of whom paid part', async () => {
    const user = userEvent.setup()
    const { save, onClose, sheet } = await openSheet('new')
    expect(sheet.getByText('You and Ash both see this. Your friends do not.')).toBeInTheDocument()
    await user.type(sheet.getByLabelText('What was it'), 'Steamboat')
    await user.type(sheet.getByLabelText('Amount to collect'), '60.01')
    await user.type(sheet.getByLabelText('Name'), 'Robin')
    await user.type(sheet.getByLabelText('Paid already'), '10')
    await user.click(sheet.getByRole('button', { name: 'Add person' }))
    const second = within(sheet.getByRole('group', { name: 'Person 2' }))
    await user.type(second.getByLabelText('Name'), 'Sam')
    await user.selectOptions(sheet.getByLabelText('Who gets the money'), 'Ash')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        isNew: true,
        owedTo: 'mock-partner',
        spentOn: '2026-12-20',
        description: 'Steamboat',
        people: [
          expect.objectContaining({ name: 'Robin', owesCents: 3001, paidCents: 1000 }),
          expect.objectContaining({ name: 'Sam', owesCents: 3000, paidCents: 0 }),
        ],
      }),
    )
    expect(toast).toHaveBeenCalledWith('Saved')
    expect(onClose).toHaveBeenCalled()
  })

  it('says what is missing and saves nothing', async () => {
    const user = userEvent.setup()
    const { save, sheet } = await openSheet('new')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('Say what it was.')
    await user.type(sheet.getByLabelText('What was it'), 'Steamboat')
    await user.type(sheet.getByLabelText('Amount to collect'), '60')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(sheet.getByRole('alert')).toHaveTextContent('Give everyone a name')
    expect(save).not.toHaveBeenCalled()
  })

  it('sends the same ids again after a save that failed, so it is added once', async () => {
    const user = userEvent.setup()
    const { save, onClose, sheet } = await openSheet('new')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    save.mockRejectedValueOnce(new Error('offline'))
    await user.type(sheet.getByLabelText('What was it'), 'Steamboat')
    await user.type(sheet.getByLabelText('Amount to collect'), '60')
    await user.type(sheet.getByLabelText('Name'), 'Robin')
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(onClose).not.toHaveBeenCalled()
    await user.click(sheet.getByRole('button', { name: 'Save' }))
    expect(onClose).toHaveBeenCalled()
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0])
  })

  it('opens a bill filled in, and deletes it once confirmed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { remove, onClose, sheet } = await openSheet(hotpot ?? null)
    expect(sheet.getByLabelText('Amount to collect')).toHaveValue('90.00')
    expect(sheet.getByText('Paid $10.00 so far')).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Delete' }))
    expect(remove).toHaveBeenCalledWith('mock-friends-hotpot')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('friendFormOf', () => {
  it('starts with one empty line, or lets a bill with nobody on it be filled in', () => {
    expect(friendFormOf(null)).toMatchObject({ total: '', isEven: true, rows: [{ name: '' }] })
    expect(friendFormOf(hotpot ? { ...hotpot, people: [] } : null)).toEqual({
      total: '',
      isEven: true,
      rows: [],
    })
  })
})
