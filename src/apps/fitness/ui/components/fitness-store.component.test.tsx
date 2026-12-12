import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Probe = () => {
  const { data, run, restart } = useFitnessStore()
  return (
    <>
      <p>{data.workouts.length} workouts</p>
      <button
        onClick={() => void run((app) => app.startWorkout({ name: 'Extra', routineDayId: null }))}
      >
        Start
      </button>
      <button onClick={() => void run((app) => app.deleteSet('missing'), 'Gone')}>Delete</button>
      <button onClick={() => restart('empty')}>Empty</button>
    </>
  )
}

const renderProbe = () =>
  render(
    <FitnessStore start="sample">
      <Probe />
    </FitnessStore>,
  )

it('loads the sample data after a loading state', async () => {
  renderProbe()
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByText(/^\d+ workouts$/)).toBeInTheDocument()
})

it('turns a failed use case into words', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('Finish the workout you have open first.'),
  )
})

it('says so when it worked', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('1 workouts')).toBeInTheDocument()
})

it('reports an entry that is gone', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.'))
})
