import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneySettlementList } from './money-settlement-list.component'
import { MoneyStore } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Harness = () => {
  const { data } = useMoneyStore()
  return (
    <>
      <MoneySettlementList settlements={data.settlements} />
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
  return screen.findByRole('button', { name: 'Remove 28 Nov: Ash paid you $300.00' })
}

const confirm = vi.spyOn(window, 'confirm')
beforeEach(() => {
  confirm.mockReturnValue(true)
})
afterEach(() => {
  vi.clearAllMocks()
})

it('removes a payment recorded by mistake, and the money is owed again', async () => {
  const remove = await renderList()
  expect(screen.getByRole('status')).toHaveTextContent('41000')
  fireEvent.click(remove)
  await vi.waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('71000'))
  expect(screen.queryByText(/Ash paid you/)).not.toBeInTheDocument()
})

it('keeps the payment when you change your mind', async () => {
  confirm.mockReturnValue(false)
  fireEvent.click(await renderList())
  expect(screen.getByText('28 Nov: Ash paid you $300.00')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('41000')
})
