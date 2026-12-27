import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { createMoneyMocks } from '../../server/money.container'
import {
  MoneySplitFields,
  readSplit,
  startingSplit,
  type SplitDraft,
} from './money-split-fields.component'
import { MoneyStore } from './money-store.component'

const today = new Date(2026, 11, 20, 12)
const ME = 'mock-me'
const ASH = 'mock-partner'
const home = createMoneyMocks(today).categories.find(({ name }) => name === 'Home and mortgage')

const Fields = ({
  start,
  paidBy = ME,
  amountCents = 200_000,
}: {
  start: SplitDraft
  paidBy?: string
  amountCents?: number | null
}) => {
  const [split, setSplit] = useState(start)
  return (
    <MoneySplitFields
      value={split}
      onChange={setSplit}
      amountCents={amountCents}
      paidBy={paidBy}
      category={home ?? null}
    />
  )
}

const renderFields = async (props: Parameters<typeof Fields>[0]) => {
  render(
    <MoneyStore start="sample" today={today}>
      <Fields {...props} />
    </MoneyStore>,
  )
  await screen.findByLabelText('Split')
  return screen.getByRole('status')
}

describe('MoneySplitFields', () => {
  it('says what Ash owes when you paid, and what you owe when Ash did', async () => {
    const start = startingSplit(home ?? null, ME)
    expect(await renderFields({ start })).toHaveTextContent('Ash owes you $700.00 of $2,000.00.')
  })

  it('keeps your 65% yours when Ash paid', async () => {
    const start = startingSplit(home ?? null, ME)
    expect(await renderFields({ start, paidBy: ASH })).toHaveTextContent(
      'You owe Ash $1,300.00 of $2,000.00.',
    )
  })

  it('makes something paid for you owed in full', async () => {
    const user = userEvent.setup()
    const start = startingSplit(null, ME)
    const status = await renderFields({ start, paidBy: ASH, amountCents: 7000 })
    await user.selectOptions(screen.getByLabelText('Split'), 'All for you')
    expect(status).toHaveTextContent('You owe Ash $70.00 of $70.00.')
    await user.selectOptions(screen.getByLabelText('Split'), 'All for Ash')
    expect(status).toHaveTextContent('Nobody owes anything for this.')
  })

  it('offers the category’s usual split again once it was changed', async () => {
    const user = userEvent.setup()
    const status = await renderFields({ start: startingSplit(home ?? null, ME) })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Split'), 'Split in half')
    expect(status).toHaveTextContent('Ash owes you $1,000.00 of $2,000.00.')
    await user.click(
      screen.getByRole('button', {
        name: "Use Home and mortgage's usual split: you 65%, Ash 35%",
      }),
    )
    expect(screen.getByLabelText('You cover (%)')).toHaveValue('65')
    expect(status).toHaveTextContent('Ash owes you $700.00 of $2,000.00.')
  })

  it('asks for the amount first', async () => {
    const start = startingSplit(null, ME)
    expect(await renderFields({ start, amountCents: null })).toHaveTextContent(
      'Enter the amount to see who owes what.',
    )
  })
})

it('says when a percentage is not one', async () => {
  const user = userEvent.setup()
  const status = await renderFields({ start: startingSplit(null, ME) })
  await user.type(screen.getByLabelText('Ash covers (%)'), '0')
  expect(status).toHaveTextContent('Each percentage has to be from 0 to 100.')
})

describe('readSplit', () => {
  const bill = { amountCents: 1001, paidBy: ME, meId: ME }
  const draft = (overrides: Partial<SplitDraft>): SplitDraft => ({
    ...startingSplit(null, ME),
    ...overrides,
  })

  it('reads each choice into what is saved', () => {
    expect(readSplit(draft({ percents: { mine: '65', theirs: '35' } }), bill)).toEqual({
      ok: true,
      mode: 'percent',
      percentSplit: { personId: ME, percent: 65 },
      customCents: 0,
      owedCents: 350,
    })
    expect(readSplit(draft({ choice: 'half' }), bill)).toMatchObject({
      mode: 'half',
      percentSplit: null,
      owedCents: 500,
    })
    expect(readSplit(draft({ choice: 'custom', custom: '4.20' }), bill)).toMatchObject({
      mode: 'custom',
      customCents: 420,
      owedCents: 420,
    })
  })

  it('refuses a percentage that is not one, and a set amount past the total', () => {
    expect(readSplit(draft({ percents: { mine: '120', theirs: '' } }), bill).ok).toBe(false)
    expect(readSplit(draft({ choice: 'custom', custom: '10.02' }), bill).ok).toBe(false)
    expect(readSplit(draft({ choice: 'custom', custom: '' }), bill).ok).toBe(false)
  })
})
