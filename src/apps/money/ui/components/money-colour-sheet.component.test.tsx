import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MoneyColourSheet } from './money-colour-sheet.component'

const renderSheet = () => {
  const handlers = { onPick: vi.fn(), onClose: vi.fn() }
  render(<MoneyColourSheet title="Us" current="plum" partnerName="Mei" isOpen {...handlers} />)
  return { ...handlers, sheet: within(screen.getByRole('dialog', { name: 'Us' })) }
}

it('offers the twelve, with the one in use picked', () => {
  const { sheet } = renderSheet()
  expect(sheet.getAllByRole('radio')).toHaveLength(12)
  expect(sheet.getByRole('radio', { name: 'Plum' })).toBeChecked()
  expect(sheet.getByRole('button', { name: 'Use Plum' })).toBeInTheDocument()
})

it('changes the sample as you tap, and nothing else until you use it', async () => {
  const user = userEvent.setup()
  const { sheet, onPick, onClose } = renderSheet()
  const sample = () => sheet.getByTestId('colour-sample')
  expect(sample()).toHaveAttribute('data-money-sample', 'plum')
  await user.click(sheet.getByRole('radio', { name: 'Rust' }))
  expect(sample()).toHaveAttribute('data-money-sample', 'rust')
  expect(onPick).not.toHaveBeenCalled()
  await user.click(sheet.getByRole('button', { name: 'Use Rust' }))
  expect(onPick).toHaveBeenCalledExactlyOnceWith('rust')
  expect(onClose).toHaveBeenCalledOnce()
})
