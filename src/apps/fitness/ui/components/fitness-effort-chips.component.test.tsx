import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EffortChips } from './fitness-effort-chips.component'

it('picks an effort, and clears it when tapped again', () => {
  const onChange = vi.fn()
  const { rerender } = render(<EffortChips value={null} before={null} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'Moderate' }))
  expect(onChange).toHaveBeenLastCalledWith('moderate')
  rerender(<EffortChips value="moderate" before={null} onChange={onChange} />)
  expect(screen.getByText('2 or 3 reps left in you.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Moderate' }))
  expect(onChange).toHaveBeenLastCalledWith(null)
})

it('says what an empty answer is taken as', () => {
  render(<EffortChips value={null} before="hard" onChange={vi.fn()} />)
  expect(screen.getByText('Left blank: Hard, like last time.')).toBeInTheDocument()
})
