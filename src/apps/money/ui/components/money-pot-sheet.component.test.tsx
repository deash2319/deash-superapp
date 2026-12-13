import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyPotSheet, type PotSheetTarget } from './money-pot-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const renderSheet = (target: PotSheetTarget) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={today}>
      <MoneyPotSheet target={target} onClose={onClose} />
    </MoneyStore>,
  )
  return onClose
}

describe('MoneyPotSheet', () => {
  it('starts a new pot', async () => {
    const user = userEvent.setup()
    const onClose = renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'New pot' })
    await user.type(within(sheet).getByLabelText('Saving for'), 'Japan trip')
    await user.type(within(sheet).getByLabelText('Target'), '6000')
    await user.click(within(sheet).getByRole('button', { name: 'Save pot' }))
    expect(toast).toHaveBeenCalledWith('Pot saved')
    expect(onClose).toHaveBeenCalled()
  })

  it('asks for a name and a target', async () => {
    const user = userEvent.setup()
    renderSheet('new')
    const sheet = await screen.findByRole('dialog', { name: 'New pot' })
    await user.click(within(sheet).getByRole('button', { name: 'Save pot' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Give the pot a name.')
    await user.type(within(sheet).getByLabelText('Saving for'), 'Japan trip')
    await user.click(within(sheet).getByRole('button', { name: 'Save pot' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Enter a target above $0.')
  })

  it('opens a pot filled in', async () => {
    const wedding = createMoneyMocks(today).pots[0] ?? null
    renderSheet(wedding)
    const sheet = await screen.findByRole('dialog', { name: 'Edit pot' })
    expect(within(sheet).getByLabelText('Saving for')).toHaveValue('Wedding')
    expect(within(sheet).getByLabelText('Target')).toHaveValue('20000.00')
    expect(within(sheet).getByLabelText('By (optional)')).toHaveValue('2027-11-27')
  })
})
