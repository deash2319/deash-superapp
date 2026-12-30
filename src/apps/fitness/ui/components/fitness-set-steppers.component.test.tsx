import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SetSteppers } from './fitness-set-steppers.component'

const value = { weightKg: 60, reps: 8, durationSeconds: 45 }

it('changes weight and reps', () => {
  const onChange = vi.fn()
  render(<SetSteppers timed={false} stepKg={2.5} value={value} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'More weight' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...value, weightKg: 62.5 })
  fireEvent.click(screen.getByRole('button', { name: 'Less reps' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...value, reps: 7 })
  expect(screen.queryByLabelText('Time')).not.toBeInTheDocument()
})

it('calls the weight added weight for a bodyweight exercise', () => {
  render(<SetSteppers timed={false} isAdded stepKg={2.5} value={value} onChange={vi.fn()} />)
  expect(screen.getByLabelText('Added weight')).toHaveValue('60')
})

it('changes the seconds and the added weight of a hold', () => {
  const onChange = vi.fn()
  render(<SetSteppers timed stepKg={2.5} value={value} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'More time' }))
  expect(onChange).toHaveBeenCalledWith({ ...value, durationSeconds: 50 })
  fireEvent.click(screen.getByRole('button', { name: 'More added weight' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...value, weightKg: 62.5 })
  expect(screen.queryByLabelText('Reps')).not.toBeInTheDocument()
})
