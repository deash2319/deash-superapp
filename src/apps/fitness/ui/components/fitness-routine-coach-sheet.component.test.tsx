import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RoutineDraft } from '../../domain/fitness-coach.entity'
import type { FitnessCoach } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { RoutineCoachSheet } from './fitness-routine-coach-sheet.component'
import { FitnessStore } from './fitness-store.component'

const DRAFT: RoutineDraft = {
  name: 'Upper lower',
  summary: 'Heavy compounds first, then accessories.',
  days: [
    {
      name: 'Upper',
      exercises: [
        {
          exerciseKey: 'bench_press',
          sets: 3,
          repsLow: 4,
          repsHigh: 6,
          percentOfMax: 85,
          restSeconds: 180,
          note: '',
        },
        {
          exerciseKey: 'tire_flip',
          sets: 3,
          repsLow: 5,
          repsHigh: 5,
          percentOfMax: null,
          restSeconds: 120,
          note: '',
        },
      ],
    },
  ],
}

const coachWith = (draftRoutine: FitnessCoach['draftRoutine']): FitnessCoach => ({
  draftRoutine,
  planToday: vi.fn(),
  formTips: vi.fn(),
  estimateCalories: vi.fn(),
})

const RoutineName = () => <p>Plan: {useFitnessStore().data.routine?.name}</p>

const renderSheet = (coach?: FitnessCoach, onOpenChange = vi.fn()) => {
  render(
    <FitnessStore start="sample" coach={coach}>
      <RoutineCoachSheet open onOpenChange={onOpenChange} />
      <RoutineName />
    </FitnessStore>,
  )
  return onOpenChange
}

describe('RoutineCoachSheet', () => {
  it('asks the coach with the form, previews the routine and uses it', async () => {
    const draftRoutine = vi.fn<FitnessCoach['draftRoutine']>(async () => ({
      ok: true,
      value: DRAFT,
    }))
    const onOpenChange = renderSheet(coachWith(draftRoutine))
    const form = await screen.findByRole('form', { name: 'Routine request' })
    expect(within(form).getByText(/Google may keep what is sent/)).toBeInTheDocument()
    fireEvent.change(within(form).getByLabelText('Goal'), { target: { value: 'muscle' } })
    fireEvent.change(within(form).getByLabelText('Days a week'), { target: { value: '2' } })
    fireEvent.change(within(form).getByLabelText('Anything else for the coach (optional)'), {
      target: { value: 'No barbell on Fridays' },
    })
    fireEvent.click(within(form).getByRole('button', { name: 'Draft a routine' }))

    const preview = await screen.findByRole('region', { name: 'Preview' })
    expect(within(preview).getByText('Upper lower')).toBeInTheDocument()
    expect(draftRoutine.mock.calls[0]?.[0].request).toEqual({
      goal: 'muscle',
      daysPerWeek: 2,
      minutesPerSession: 60,
      note: 'No barbell on Fridays',
    })
    expect(screen.getByRole('region', { name: 'Upper' })).toBeInTheDocument()
    expect(screen.getByText('Go easy: shoulder')).toBeInTheDocument()
    const leftOut = screen.getByRole('region', { name: 'Left out' })
    expect(within(leftOut).getByText('tire_flip: not in your exercise list')).toBeInTheDocument()
    expect(screen.getByText(/replaces Push, pull, legs/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Use this routine' }))
    expect(await screen.findByText('Plan: Upper lower')).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('goes back to the form to try again', async () => {
    renderSheet(coachWith(vi.fn(async () => ({ ok: true as const, value: DRAFT }))))
    fireEvent.click(await screen.findByRole('button', { name: 'Draft a routine' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('form', { name: 'Routine request' })).toBeInTheDocument()
  })

  it('checks the numbers before asking', async () => {
    const draftRoutine = vi.fn()
    renderSheet(coachWith(draftRoutine))
    const form = await screen.findByRole('form', { name: 'Routine request' })
    fireEvent.change(within(form).getByLabelText('Days a week'), { target: { value: '9' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Draft a routine' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick between 1 and 7 days a week.')
    fireEvent.change(within(form).getByLabelText('Days a week'), { target: { value: '3' } })
    fireEvent.change(within(form).getByLabelText('Minutes a session'), { target: { value: '5' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Draft a routine' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick between 20 and 180 minutes')
    expect(draftRoutine).not.toHaveBeenCalled()
  })

  it('stays on the form when the coach cannot answer', async () => {
    renderSheet()
    fireEvent.click(await screen.findByRole('button', { name: 'Draft a routine' }))
    expect(await screen.findByRole('button', { name: 'Draft a routine' })).toBeEnabled()
    expect(screen.queryByRole('region', { name: 'Preview' })).not.toBeInTheDocument()
  })
})
