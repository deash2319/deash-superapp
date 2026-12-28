import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { MoneyPercentFields, pairFrom } from './money-percent-fields.component'

const Fields = ({ start }: { start: number }) => {
  const [pair, setPair] = useState(() => pairFrom(start))
  return <MoneyPercentFields partnerName="Ash" value={pair} onChange={setPair} />
}

describe('MoneyPercentFields', () => {
  it('fills in the other side, from either side', async () => {
    const user = userEvent.setup()
    render(<Fields start={65} />)
    const mine = screen.getByLabelText('You cover (%)')
    const theirs = screen.getByLabelText('Ash covers (%)')
    expect(theirs).toHaveValue('35')
    await user.clear(mine)
    expect(theirs).toHaveValue('')
    await user.type(mine, '62.5')
    expect(theirs).toHaveValue('37.5')
    await user.clear(theirs)
    await user.type(theirs, '100')
    expect(mine).toHaveValue('0')
  })

  it('leaves the other side empty while what is typed is not a percentage', async () => {
    const user = userEvent.setup()
    render(<Fields start={50} />)
    const mine = screen.getByLabelText('You cover (%)')
    await user.clear(mine)
    await user.type(mine, '120')
    expect(mine).toHaveValue('120')
    expect(screen.getByLabelText('Ash covers (%)')).toHaveValue('')
  })
})

describe('pairFrom', () => {
  it('starts both sides from yours', () => {
    expect(pairFrom(64.35)).toEqual({ mine: '64.35', theirs: '35.65' })
  })
})
