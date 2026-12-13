import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMoneyMocks } from '../../server/money.container'
import { MoneyCategoriseSheet } from './money-categorise-sheet.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const mocks = createMoneyMocks(today)
const fairPrice = mocks.transactions.find(({ description }) => description === 'FairPrice Xtra')

describe('MoneyCategoriseSheet', () => {
  it('files the charge under the category picked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <MoneyStore start="sample" today={today}>
        <MoneyCategoriseSheet transaction={fairPrice ?? null} onClose={onClose} />
      </MoneyStore>,
    )
    const sheet = await screen.findByRole('dialog', { name: 'Pick a category' })
    expect(within(sheet).getByText('FairPrice Xtra, $38.55')).toBeInTheDocument()
    const remember = within(sheet).getByRole('checkbox', {
      name: 'Always file charges from FairPrice Xtra here',
    })
    expect(remember).toBeChecked()
    await user.click(within(sheet).getByRole('button', { name: 'Food' }))
    expect(toast).toHaveBeenCalledWith('Filed under Food')
    expect(onClose).toHaveBeenCalled()
  })

  it('stays closed with no charge', () => {
    render(
      <MoneyStore start="sample" today={today}>
        <MoneyCategoriseSheet transaction={null} onClose={vi.fn()} />
      </MoneyStore>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
