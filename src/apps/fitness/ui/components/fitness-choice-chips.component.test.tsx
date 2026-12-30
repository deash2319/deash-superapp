import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ChoiceChips } from './fitness-choice-chips.component'

it('shows one choice as picked and reports another', () => {
  const onChange = vi.fn()
  render(
    <ChoiceChips
      label="Intensity"
      value="easy"
      options={['easy', 'hard']}
      labels={{ easy: 'Easy', hard: 'Hard' }}
      onChange={onChange}
    />,
  )
  expect(screen.getByRole('group', { name: 'Intensity' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Easy' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'Hard' }))
  expect(onChange).toHaveBeenCalledWith('hard')
})
