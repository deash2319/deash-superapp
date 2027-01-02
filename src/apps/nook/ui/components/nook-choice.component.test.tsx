import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NookChoice } from './nook-choice.component'

it('is a set of radio buttons', () => {
  const onChange = vi.fn()
  const options = [
    { value: 'kobo', label: 'Kobo' },
    { value: 'paper', label: 'Paper' },
  ] as const
  render(<NookChoice label="Format" options={options} value="kobo" onChange={onChange} />)
  expect(screen.getByRole('radiogroup', { name: 'Format' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Kobo' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'Paper' }))
  expect(onChange).toHaveBeenCalledWith('paper')
})
