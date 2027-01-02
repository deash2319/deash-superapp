import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyPaidBack } from './money-paid-back.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onOpenBill = vi.fn()
const Harness = () => {
  const { data } = useMoneyStore()
  return (
    <>
      <MoneyPaidBack payments={data.paidBack} onOpenBill={onOpenBill} />
      <output>{data.balanceCents}</output>
    </>
  )
}

const renderList = async () => {
  render(
    <MoneyStore start="sample" today={new Date(2026, 11, 20, 12)}>
      <Harness />
    </MoneyStore>,
  )
  expect(await screen.findByText('Ash paid you')).toBeInTheDocument()
}

const confirm = vi.spyOn(window, 'confirm')
beforeEach(() => {
  confirm.mockReturnValue(true)
})
afterEach(() => {
  vi.clearAllMocks()
})

const undoButton = () =>
  screen.getByRole('button', { name: 'Undo the payment of $300.00', hidden: true })

it('shows who paid whom and the bills it settled, which can still be fixed', async () => {
  await renderList()
  expect(screen.getByText('28 Nov · 1 bill')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /^SP utilities/, hidden: true }))
  expect(onOpenBill).toHaveBeenCalledWith(expect.objectContaining({ description: 'SP utilities' }))
})

it('undoes a payment recorded by mistake, and the money is owed again', async () => {
  await renderList()
  expect(screen.getByRole('status')).toHaveTextContent('41000')
  fireEvent.click(undoButton())
  await vi.waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('71000'))
  expect(screen.queryByText('Ash paid you')).not.toBeInTheDocument()
})

it('keeps the payment when you change your mind', async () => {
  confirm.mockReturnValue(false)
  await renderList()
  fireEvent.click(undoButton())
  expect(screen.getByText('Ash paid you')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('41000')
})
