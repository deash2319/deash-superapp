import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { TopSetChart } from './fitness-top-set-chart.component'

const point = (id: string, weightKg: number) => ({
  workoutId: id,
  startedAt: new Date(2026, 11, Number(id)),
  weightKg,
})

it('sums up the change across workouts', () => {
  render(
    <TopSetChart name="Bench press" points={[point('1', 52.5), point('2', 55), point('3', 60)]} />,
  )
  expect(
    screen.getByText('Bench press: 52.5 kg to 60 kg over 3 workouts, up 7.5 kg.'),
  ).toBeInTheDocument()
})

it('handles one workout', () => {
  render(<TopSetChart name="Squat" points={[point('1', 80)]} />)
  expect(screen.getByText('Squat: 80 kg so far.')).toBeInTheDocument()
})

it('says when there is nothing yet', () => {
  render(<TopSetChart name="Squat" points={[]} />)
  expect(screen.getByText('No sets of squat yet.')).toBeInTheDocument()
})
