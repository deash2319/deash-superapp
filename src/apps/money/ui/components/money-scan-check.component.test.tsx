import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { testScan } from '../../domain/money-scan.fixture'
import { scanFormOf, type ScanForm } from '../../domain/money-scan-form.entity'
import { useBillPeople } from '../hooks/use-money-bill-people.hook'
import { MoneyScanCheck } from './money-scan-check.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 12, 12)
const mine = { kind: 'member' as const, id: 'mock-me' }

const Harness = () => {
  const people = useBillPeople([])
  const [form, setForm] = useState<ScanForm>(() => ({
    ...scanFormOf(testScan()),
    payer: mine,
    present: ['mock-me', 'mock-partner'],
  }))
  return (
    <MoneyScanCheck
      form={form}
      onChange={setForm}
      people={people}
      whoWasThere={<p>Who was there</p>}
    />
  )
}

const renderCheck = async () => {
  render(
    <MoneyStore start="sample" today={today}>
      <Harness />
    </MoneyStore>,
  )
  return screen.findByLabelText('Where')
}

describe('MoneyScanCheck', () => {
  it('shows the receipt as it was read, with service, GST and the total', async () => {
    expect(await renderCheck()).toHaveValue('Steamboat House')
    expect(screen.getByLabelText('Item 1')).toHaveValue('Steamboat set')
    expect(screen.getByLabelText('Item 1 price')).toHaveValue('48.00')
    expect(screen.getByRole('button', { name: '10% service, 9% GST $14.93' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Date Today' })).toBeInTheDocument()
    expect(screen.getByText('$89.93')).toBeInTheDocument()
  })

  it('adds a discount, with its minus already there', async () => {
    const user = userEvent.setup()
    await renderCheck()
    await user.click(screen.getByRole('button', { name: 'Add discount' }))
    const names = screen.getAllByLabelText(/^Item \d+$/)
    expect(names.at(-1)).toHaveValue('Discount')
    expect(screen.getAllByLabelText(/^Item \d+ price$/).at(-1)).toHaveValue('-')
  })

  it('changes items, rates and who paid', async () => {
    const user = userEvent.setup()
    await renderCheck()
    await user.click(screen.getByRole('button', { name: 'Remove item 3' }))
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    await user.type(screen.getByLabelText('Item 3'), 'Tea')
    await user.type(screen.getByLabelText('Item 3 price'), '7')
    await user.click(screen.getByRole('button', { name: /service/ }))
    await user.clear(screen.getByLabelText('Service %'))
    await user.clear(screen.getByLabelText('GST %'))
    expect(screen.getByText('$70.00')).toBeInTheDocument()

    const payers = within(screen.getByRole('group', { name: 'Who paid' }))
    await user.click(payers.getByRole('button', { name: 'Ash' }))
    expect(payers.getByRole('button', { name: 'Ash' })).toHaveAttribute('aria-pressed', 'true')
  })
})
