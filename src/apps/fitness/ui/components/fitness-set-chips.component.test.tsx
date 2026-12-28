import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { LiftSet } from '../../domain/fitness-workout.entity'
import { SetChips } from './fitness-set-chips.component'

const set = (setNo: number): LiftSet => ({
  id: `s${setNo}`,
  workoutId: 'w1',
  exerciseId: 'e1',
  setNo,
  reps: 8,
  weightKg: 62.5,
  doneAt: new Date('2026-12-15T12:00:00Z'),
})

it('shows done sets, then the planned ones still to do', () => {
  render(<SetChips done={[set(1), set(2)]} planned={3} />)
  const items = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(items).toEqual(['62.5 × 8', '62.5 × 8', 'Set 3'])
  expect(screen.getByRole('button', { name: 'Set 2: 62.5 kg × 8. Change' })).toBeInTheDocument()
})

it('opens a done set to change it, showing which one is open', () => {
  const onEdit = vi.fn()
  render(<SetChips done={[set(1)]} planned={1} onEdit={onEdit} editingId="s1" />)
  const chip = screen.getByRole('button', { name: 'Set 1: 62.5 kg × 8. Change' })
  expect(chip).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(chip)
  expect(onEdit).toHaveBeenCalledWith(set(1))
})

it('shows extra sets past the plan', () => {
  render(<SetChips done={[set(1), set(2)]} planned={1} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

it('shows nothing with no plan and no sets', () => {
  const { container } = render(<SetChips done={[]} planned={0} />)
  expect(container).toBeEmptyDOMElement()
})

it('shows a hold as its seconds', () => {
  render(
    <SetChips
      done={[
        {
          id: 'h',
          workoutId: 'w',
          exerciseId: 'e',
          setNo: 1,
          weightKg: 0,
          reps: 0,
          durationSeconds: 45,
          doneAt: new Date(),
        },
      ]}
      planned={0}
    />,
  )
  expect(screen.getByRole('button', { name: 'Set 1: 45 s. Change' })).toHaveTextContent('45 s')
})
