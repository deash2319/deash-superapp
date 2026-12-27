import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMoneyMocks } from '../../server/money.container'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyStore } from './money-store.component'
import {
  MoneyTransactionSheet,
  type TransactionSheetTarget,
} from './money-transaction-sheet.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const dinTaiFung = createMoneyMocks(today).transactions.find(
  ({ description }) => description === 'Din Tai Fung',
)

const renderSheet = (target: TransactionSheetTarget) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyTransactionSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return onClose
}

describe('MoneyTransactionSheet', () => {
  it('adds a charge', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a charge' })
    expect(within(sheet).getByText('Only you can see this.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('What was it'), 'Toast Box')
    await user.type(within(sheet).getByLabelText('Amount'), '8.40')
    await user.selectOptions(within(sheet).getByLabelText(/^Category/), 'Food')
    await user.click(within(sheet).getByRole('button', { name: 'Save charge' }))
    expect(toast).toHaveBeenCalledWith('Saved')
    expect(onClose).toHaveBeenCalled()
  })

  it('says what is missing', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'Add a charge' })
    await user.click(within(sheet).getByRole('button', { name: 'Save charge' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Say what it was.')
    await user.type(within(sheet).getByLabelText('What was it'), 'Toast Box')
    await user.click(within(sheet).getByRole('button', { name: 'Save charge' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Enter an amount above $0.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opens a charge filled in, and deletes it once confirmed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet(dinTaiFung ?? null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit charge' })
    expect(within(sheet).getByLabelText('What was it')).toHaveValue('Din Tai Fung')
    expect(within(sheet).getByLabelText('Amount')).toHaveValue('96.00')
    await user.click(within(sheet).getByRole('button', { name: 'Delete charge' }))
    expect(toast).toHaveBeenCalledWith('Deleted')
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps the charge when the delete is not confirmed', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onClose = renderSheet(dinTaiFung ?? null)
    const sheet = await screen.findByRole('dialog', { name: 'Edit charge' })
    await user.click(within(sheet).getByRole('button', { name: 'Delete charge' }))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('stays closed with nothing to show', () => {
    renderSheet(null)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves one charge however often Save is tapped', async () => {
    const Count = () => {
      const { data } = useMoneyStore()
      return <output>{JSON.stringify(data).match(/"description":"Toast Box"/g)?.length}</output>
    }
    const onClose = vi.fn()
    render(
      <MoneyStore start="sample" today={today}>
        <MoneyTransactionSheet target="new" onClose={onClose} />
        <Count />
      </MoneyStore>,
    )
    const sheet = await screen.findByRole('dialog', { name: 'Add a charge' })
    const type = (label: string, value: string) =>
      fireEvent.change(within(sheet).getByLabelText(label), { target: { value } })
    type('What was it', 'Toast Box')
    type('Amount', '8.40')
    const save = within(sheet).getByRole('button', { name: 'Save charge' })
    fireEvent.click(save)
    fireEvent.click(save)
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('status', { hidden: true })).toHaveTextContent('1')
  })
})
