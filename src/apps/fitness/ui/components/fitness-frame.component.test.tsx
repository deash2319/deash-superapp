import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EMPTY_OVERVIEW } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessFrame } from './fitness-frame.component'

vi.mock('../../server/fitness.actions', () => ({ getOverviewAction: vi.fn() }))

const Count = () => <p>{useFitnessStore().data.workouts.length} workouts</p>

it('gives a laptop screen the data the server read', () => {
  render(
    <FitnessFrame initial={EMPTY_OVERVIEW}>
      <Count />
    </FitnessFrame>,
  )
  expect(screen.getByText('0 workouts')).toBeInTheDocument()
})
