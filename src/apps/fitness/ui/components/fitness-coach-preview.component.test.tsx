import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { exerciseFromLibrary } from '../../domain/fitness-exercise.entity'
import { CoachPreview } from './fitness-coach-preview.component'

it('shows a plan with its new lifts, what was left out and the medical note', () => {
  const dip = exerciseFromLibrary('dip', 'dip')
  render(
    <CoachPreview
      preview={{
        routine: {
          id: 'r',
          personId: 'p',
          name: 'Push',
          goal: 'strength',
          daysPerWeek: 1,
          startedOn: '2026-12-30',
          madeBy: 'ai',
          summary: 'Fresh chest.',
          isActive: false,
          days: [
            {
              id: 'd',
              name: 'Push day',
              exercises: [
                {
                  id: 'e',
                  exerciseId: 'dip',
                  sets: 3,
                  repsLow: 5,
                  repsHigh: 8,
                  targetKg: null,
                  restSeconds: 120,
                  note: '',
                },
              ],
            },
          ],
        },
        newLifts: [dip],
        removed: [{ exerciseKey: 'x', name: 'Back squat', reason: 'loads your knee' }],
      }}
      exercises={[]}
      injuries={[]}
    />,
  )
  expect(screen.getByRole('region', { name: 'Preview' })).toHaveTextContent('Fresh chest.')
  const day = screen.getByRole('region', { name: 'Push day' })
  expect(within(day).getByText('Dip')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Left out' })).toHaveTextContent(
    'Back squat: loads your knee',
  )
  expect(screen.getByText(/New to your list: Dip/)).toBeInTheDocument()
  expect(screen.getByText(/not medical advice/i)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Push' })).toBeInTheDocument()
})
