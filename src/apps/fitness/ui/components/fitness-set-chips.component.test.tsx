import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { LiftSet } from '../../domain/fitness-workout.entity'
import { SetChips } from './fitness-set-chips.component'

const set = (setNo: number): LiftSet => ({
  id: `s${setNo}`,
  workoutId: 'w1',
  exerciseId: 'e1',
  setNo,
  reps: 8,
  weightKg: 62.5,
  doneAt: new Date(),
})

it('shows done sets, then the planned ones still to do', () => {
  render(<SetChips done={[set(1), set(2)]} planned={3} />)
  const items = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(items).toEqual(['Set 1 done: 62.5 × 8', 'Set 2 done: 62.5 × 8', 'Set 3'])
})

it('shows extra sets past the plan', () => {
  render(<SetChips done={[set(1), set(2)]} planned={1} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

it('shows nothing with no plan and no sets', () => {
  const { container } = render(<SetChips done={[]} planned={0} />)
  expect(container).toBeEmptyDOMElement()
})
