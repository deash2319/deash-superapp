import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { ExactSplit } from '../../domain/money-split-draft.entity'
import { MoneyExactSplit } from './money-exact-split.component'

const Rows = ({ amountCents }: { amountCents: number | null }) => {
  const [split, setSplit] = useState<ExactSplit>({ kind: 'exact', typed: 'theirs', value: '45' })
  return (
    <MoneyExactSplit
      value={split}
      onChange={setSplit}
      amountCents={amountCents}
      sides={{ mine: 'Your share', theirs: 'Mei owes you' }}
      names={{ mine: 'Robin', theirs: 'Mei' }}
    />
  )
}

describe('MoneyExactSplit', () => {
  it('fills in the other side, whichever you type', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Rows amountCents={12_000} />)
    const mine = screen.getByLabelText('Your share')
    const theirs = screen.getByLabelText('Mei owes you')
    expect(theirs).toHaveValue('45')
    expect(mine).toHaveValue('75.00')
    rerender(<Rows amountCents={10_000} />)
    expect(theirs).toHaveValue('45')
    expect(mine).toHaveValue('55.00')
    await user.clear(mine)
    await user.type(mine, '20.5')
    expect(mine).toHaveValue('20.5')
    expect(theirs).toHaveValue('79.50')
  })

  it('leaves the other side empty until there is an amount it fits in', () => {
    const { rerender } = render(<Rows amountCents={null} />)
    expect(screen.getByLabelText('Your share')).toHaveValue('')
    rerender(<Rows amountCents={4000} />)
    expect(screen.getByLabelText('Your share')).toHaveValue('')
  })
})
