import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneySplitPresetSheet, type SplitPresetTarget } from './money-split-preset-sheet.component'
import { MoneyStore } from './money-store.component'

const renderSheet = async (target: SplitPresetTarget | null) => {
  const onClose = vi.fn()
  render(
    <MoneyStore start="sample" today={new Date(2026, 11, 20, 12)}>
      <p>ready</p>
      <MoneySplitPresetSheet target={target} partnerName="Ash" onClose={onClose} />
    </MoneyStore>,
  )
  await screen.findByText('ready')
  return onClose
}

it('stays closed without a stop to add or change', async () => {
  await renderSheet(null)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('starts empty for a new stop, and closes once it is saved', async () => {
  const user = userEvent.setup()
  const onClose = await renderSheet({ preset: null })
  const mine = screen.getByLabelText('You cover (%)')
  expect(mine).toHaveValue('')
  expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  await user.type(mine, '20')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce())
})

it('reads a stop written for the other person from my side', async () => {
  await renderSheet({ preset: { id: 'a', personId: 'mock-partner', percent: 65 } })
  expect(screen.getByLabelText('You cover (%)')).toHaveValue('35')
  expect(screen.getByLabelText('Ash covers (%)')).toHaveValue('65')
})
