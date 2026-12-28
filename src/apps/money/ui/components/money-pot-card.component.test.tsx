import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { Pot } from '../../domain/money-pot.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyPotCard } from './money-pot-card.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)

const FirstPot = ({ onEdit }: { onEdit: (pot: Pot) => void }) => {
  const { data } = useMoneyStore()
  const entry = data.pots[0]
  if (!entry) return null
  return <MoneyPotCard pot={entry.pot} progress={entry.progress} onEdit={onEdit} />
}

const renderCard = async (onEdit = vi.fn()) => {
  render(
    <MoneyStore start="sample" today={today}>
      <FirstPot onEdit={onEdit} />
    </MoneyStore>,
  )
  return { onEdit, card: await screen.findByRole('region', { name: 'Wedding pot' }) }
}

describe('MoneyPotCard', () => {
  it('shows how far along the pot is and who put in what', async () => {
    const { card } = await renderCard()
    expect(card).toHaveTextContent('Wedding pot · 27 Nov 2027')
    expect(card).toHaveTextContent('$6,200 of $20,000')
    expect(within(card).getByRole('progressbar', { name: 'Wedding saved' })).toHaveAttribute(
      'aria-valuenow',
      '31',
    )
    expect(card).toHaveTextContent('You $3,700 · Ash $2,500 · $1,150 a month to get there')
  })

  it('opens the pot to edit', async () => {
    const user = userEvent.setup()
    const { onEdit, card } = await renderCard()
    await user.click(within(card).getByRole('button', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Wedding' }))
  })

  it('records money put in, and money taken out', async () => {
    const user = userEvent.setup()
    const { card } = await renderCard()
    await user.click(within(card).getByRole('button', { name: 'Add money' }))
    let sheet = await screen.findByRole('dialog', { name: 'Wedding pot' })
    await user.type(within(sheet).getByLabelText('Amount'), '200')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(toast).toHaveBeenCalledWith('Added $200')
    expect(card).toHaveTextContent('$6,400 of $20,000')

    await user.click(within(card).getByRole('button', { name: 'Add money' }))
    sheet = await screen.findByRole('dialog', { name: 'Wedding pot' })
    await user.type(within(sheet).getByLabelText('Amount'), '50')
    await user.click(within(sheet).getByRole('radio', { name: 'Take out' }))
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(toast).toHaveBeenCalledWith('Took $50 out')
  })

  it('asks for an amount', async () => {
    const user = userEvent.setup()
    const { card } = await renderCard()
    await user.click(within(card).getByRole('button', { name: 'Add money' }))
    const sheet = await screen.findByRole('dialog', { name: 'Wedding pot' })
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Enter an amount above $0.')
  })
})
