import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { FitnessCoach } from '../../server/fitness.container'
import { unavailableCoach } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachTodaySheet } from './fitness-coach-today-sheet.component'
import { FitnessStore } from './fitness-store.component'

const planToday = vi.fn<FitnessCoach['planToday']>(async () => ({
  ok: true,
  value: {
    name: 'Push',
    summary: 'Your legs worked yesterday.',
    days: [
      {
        name: 'Push',
        exercises: [
          {
            exerciseKey: 'dip',
            sets: 3,
            repsLow: 5,
            repsHigh: 8,
            percentOfMax: null,
            restSeconds: 120,
            note: '',
          },
        ],
      },
    ],
  },
}))

const Open = () => {
  const { data } = useFitnessStore()
  const open = data.workouts.find((workout) => !workout.endedAt)
  return (
    <p>
      In progress: {open?.name ?? 'none'}, plan {data.openPlan?.name ?? 'none'}
    </p>
  )
}

const renderSheet = (coach?: FitnessCoach, onOpenChange = vi.fn()) => {
  render(
    <FitnessStore start="empty" coach={coach}>
      <CoachTodaySheet open onOpenChange={onOpenChange} />
      <Open />
    </FitnessStore>,
  )
  return onOpenChange
}
const withToday: FitnessCoach = { ...unavailableCoach, planToday }

describe('CoachTodaySheet', () => {
  it('asks with the focus, minutes and note, shows the plan and starts it', async () => {
    const onOpenChange = renderSheet(withToday)
    const form = await screen.findByRole('form', { name: 'Workout request' })
    expect(within(form).getByText(/Google may keep what is sent/)).toBeInTheDocument()
    fireEvent.change(within(form).getByLabelText('Focus'), { target: { value: 'push' } })
    fireEvent.change(within(form).getByLabelText('Minutes'), { target: { value: '45' } })
    fireEvent.change(within(form).getByLabelText('Anything else for the coach (optional)'), {
      target: { value: 'No barbell' },
    })
    fireEvent.click(within(form).getByRole('button', { name: 'Plan my workout' }))

    expect(await screen.findByRole('region', { name: 'Preview' })).toHaveTextContent(
      'Your legs worked yesterday.',
    )
    expect(planToday.mock.calls[0]?.[0].request).toEqual({
      focus: 'push',
      minutes: 45,
      note: 'No barbell',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Start this workout' }))
    expect(await screen.findByText('In progress: Push, plan Push')).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('goes back to the form, with what was asked still there, to try again', async () => {
    renderSheet(withToday)
    fireEvent.change(await screen.findByLabelText('Minutes'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Plan my workout' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(screen.getByLabelText('Minutes')).toHaveValue('30')
  })

  it('checks the minutes before asking', async () => {
    planToday.mockClear()
    renderSheet(withToday)
    fireEvent.change(await screen.findByLabelText('Minutes'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Plan my workout' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick between 20 and 180 minutes.')
    expect(planToday).not.toHaveBeenCalled()
  })

  it('stays on the form when the coach cannot answer', async () => {
    renderSheet()
    fireEvent.click(await screen.findByRole('button', { name: 'Plan my workout' }))
    expect(await screen.findByRole('button', { name: 'Plan my workout' })).toBeEnabled()
    expect(screen.queryByRole('region', { name: 'Preview' })).not.toBeInTheDocument()
  })
})
