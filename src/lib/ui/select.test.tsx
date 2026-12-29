import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Select } from './select'

describe('Select', () => {
  it('is a native select that passes its props on', () => {
    render(
      <Select aria-label="Goal" defaultValue="b" className="h-11">
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    )
    const select = screen.getByRole('combobox', { name: 'Goal' })
    expect(select).toHaveValue('b')
    expect(select).toHaveClass('h-11', 'w-full')
    expect(select).not.toHaveClass('h-12')
  })
})
