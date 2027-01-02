import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { startingSplit, type SplitDraft } from '../../domain/money-split-draft.entity'
import { createMoneyMocks } from '../../server/money.container'
import { MoneySplitFields } from './money-split-fields.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const ME = 'mock-me'
const ASH = 'mock-partner'
const home =
  createMoneyMocks(today).categories.find(({ name }) => name === 'Home and mortgage') ?? null

type FieldsProps = {
  start?: SplitDraft
  paidBy?: string
  amountCents?: number | null
  category?: typeof home
}

const Fields = ({
  start = startingSplit(null, ME),
  paidBy = ME,
  amountCents = 200_000,
  category = null,
}: FieldsProps) => {
  const [split, setSplit] = useState(start)
  return (
    <MoneySplitFields
      value={split}
      onChange={setSplit}
      amountCents={amountCents}
      paidBy={paidBy}
      category={category}
    />
  )
}

const renderFields = async (props: FieldsProps = {}) => {
  render(
    <MoneyStore start="sample" today={today}>
      <Fields {...props} />
    </MoneyStore>,
  )
  return screen.findByRole('group', { name: 'How it is split' })
}

const side = (name: string) => screen.getByText(name).parentElement
const handle = () => screen.getByRole('slider', { name: 'Split' })

beforeEach(() => localStorage.clear())

describe('MoneySplitFields', () => {
  it('starts at 50/50', async () => {
    await renderFields()
    expect(handle()).toHaveAttribute('aria-valuetext', 'You 50%, Ash 50%')
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
      '0/100',
      '35/65',
      '50/50',
      '65/35',
      '100/0',
      'Enter exact amounts',
    ])
  })

  it('can go back to an old split that is not a stop any more', async () => {
    const user = userEvent.setup()
    await renderFields({ start: { kind: 'percent', mine: 80 } })
    await user.click(screen.getByRole('button', { name: '0/100' }))
    await user.click(screen.getByRole('button', { name: '80/20' }))
    expect(handle()).toHaveAttribute('aria-valuenow', '80')
  })

  it('names the sides for who paid', async () => {
    await renderFields({ start: { kind: 'percent', mine: 65 } })
    expect(side('Your share')).toHaveTextContent('$1,300.00')
    expect(side('Ash owes you')).toHaveTextContent('$700.00')
  })

  it('keeps your 65% yours when the other person paid', async () => {
    await renderFields({ start: { kind: 'percent', mine: 65 }, paidBy: ASH })
    expect(side('You owe Ash')).toHaveTextContent('$1,300.00')
    expect(side("Ash's share")).toHaveTextContent('$700.00')
  })

  it('shows percentages until there is an amount', async () => {
    await renderFields({ amountCents: null, start: { kind: 'percent', mine: 65 } })
    expect(side('Your share')).toHaveTextContent('65%')
    expect(side('Ash owes you')).toHaveTextContent('35%')
  })

  it('shows a split that is not a stop', async () => {
    await renderFields({ start: { kind: 'percent', mine: 70 } })
    expect(handle()).toHaveAttribute('aria-valuenow', '70')
    expect(screen.getByRole('button', { name: '70/30' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('exact amounts fill in the other side, and the slider goes to the nearest stop', async () => {
    const user = userEvent.setup()
    await renderFields({ amountCents: 12_000 })
    await user.click(screen.getByRole('button', { name: 'Enter exact amounts' }))
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    const owes = screen.getByLabelText('Ash owes you')
    expect(owes).toHaveValue('60.00')
    await user.clear(owes)
    await user.type(owes, '45')
    expect(screen.getByLabelText('Your share')).toHaveValue('75.00')
    await user.click(screen.getByRole('button', { name: 'Use the slider' }))
    expect(handle()).toHaveAttribute('aria-valuenow', '65')
  })

  it('offers the category’s usual split again once it was changed', async () => {
    const user = userEvent.setup()
    await renderFields({ start: startingSplit(home, ME), category: home })
    expect(screen.queryByRole('button', { name: /usual split/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '100/0' }))
    await user.click(
      screen.getByRole('button', {
        name: "Use Home and mortgage's usual split: you 65%, Ash 35%",
      }),
    )
    expect(handle()).toHaveAttribute('aria-valuenow', '65')
  })
})
