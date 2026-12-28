import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MoneySplitTag, splitTagLabel } from './money-split-tag.component'

describe('MoneySplitTag', () => {
  it('says who the item is for and moves it on when tapped', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<MoneySplitTag forWhom="both" payerName="You" otherName="Ash" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'For: Both. Tap to change' }))
    expect(onChange).toHaveBeenCalledWith('other')
  })
})

describe('splitTagLabel', () => {
  it('names the payer, the other person, or both', () => {
    expect(splitTagLabel('both', 'You', 'Ash')).toBe('Both')
    expect(splitTagLabel('payer', 'You', 'Ash')).toBe('You')
    expect(splitTagLabel('other', 'You', 'Ash')).toBe('Ash')
  })
})
