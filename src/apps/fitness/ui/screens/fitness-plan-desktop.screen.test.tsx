import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { FitnessCoach } from '../../server/fitness.container'
import { unavailableCoach } from '../../server/fitness.container'
import { FitnessStore } from '../components/fitness-store.component'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessPlanDesktopScreen } from './fitness-plan-desktop.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const Saved = () => {
  const { data } = useFitnessStore()
  return (
    <output>
      {data.routine?.name} | {data.upcomingRoutine?.name} {data.upcomingRoutine?.startedOn}
    </output>
  )
}
const planned = (exerciseKey: string) => ({
  exerciseKey,
  sets: 3,
  repsLow: 8,
  repsHigh: 10,
  percentOfMax: 70,
  restSeconds: 90,
  note: '',
})
const draftRoutine = vi.fn<FitnessCoach['draftRoutine']>(async () => ({
  ok: true,
  value: {
    name: 'Two days',
    summary: 'Short and even.',
    days: [
      { name: 'Upper', exercises: [planned('barbell_row'), planned('chest_press_machine')] },
      { name: 'Lower', exercises: [planned('squat')] },
    ],
  },
}))

const renderPlan = () =>
  render(
    <FitnessStore start="sample" coach={{ ...unavailableCoach, draftRoutine }}>
      <FitnessPlanDesktopScreen />
      <Saved />
    </FitnessStore>,
  )
const place = (name: RegExp) => screen.getByRole('button', { name })

describe('FitnessPlanDesktopScreen', () => {
  it('opens on the current routine, weighed by the app’s rule, with nothing to save yet', async () => {
    renderPlan()
    // Every set of 80 kg squats reached the top? No: 6, 6, 5 of 6, so it stays.
    expect(
      await screen.findByRole('button', { name: /^Back squat, Leg day: 3 × 5–6, 80 kg\. Same/ }),
    ).toBeInTheDocument()
    // The careful shoulder keeps the bench where it was, though it earned a step.
    expect(place(/^Bench press, Push day: 3 × 6–8, 62\.5 kg\. Same/)).toBeInTheDocument()
    expect(place(/^Face pull, Pull day.*New to you/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start this on Monday' })).toBeDisabled()
  })

  it('swaps a lift from its menu, keeping the sets, and steps back with Undo', async () => {
    renderPlan()
    await screen.findByText('Next week')
    await userEvent.click(place(/^Back squat, Leg day/))
    const menu = within(screen.getByRole('dialog', { name: 'Change Back squat' }))
    expect(menu.getByRole('button', { name: /Leg press.*already that day/ })).toBeDisabled()
    await userEvent.click(menu.getByRole('button', { name: /^Goblet squat/ }))
    expect(place(/^Goblet squat, Leg day: 3 × 4–6\. New to you/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(place(/^Back squat, Leg day/)).toBeInTheDocument()
  })

  it('removes a lift, and adds one from the bank to a day', async () => {
    renderPlan()
    await screen.findByText('Next week')
    await userEvent.click(place(/^Face pull, Pull day/))
    await userEvent.click(screen.getByRole('button', { name: 'Remove from Pull day' }))
    expect(screen.queryByRole('button', { name: /^Face pull, Pull day/ })).not.toBeInTheDocument()
    await userEvent.click(place(/^Bench press\. Add it to a day/))
    const menu = within(screen.getByRole('dialog', { name: 'Add Bench press' }))
    expect(menu.getByRole('button', { name: /Push day.*already there/ })).toBeDisabled()
    await userEvent.click(menu.getByRole('button', { name: /^Leg day/ }))
    expect(place(/^Bench press, Leg day/)).toBeInTheDocument()
  })

  it('swaps by dragging the bank end of a thread, and puts it back with Escape', async () => {
    const { container } = renderPlan()
    await screen.findByText('Next week')
    const svg = screen.getByRole('group', { name: 'Your lifts on the left, the week on the right' })
    const grab = () => container.querySelector('[data-thread="Bench press"]') as Element
    // The rows sit where the drawing put them: the first two push lifts.
    const rowY = (name: string) =>
      Number(
        within(svg)
          .getByRole('button', { name: new RegExp(`^${name}\\. Add it`) })
          .querySelector('circle')
          ?.getAttribute('cy'),
      )
    fireEvent.pointerDown(grab(), { pointerId: 1 })
    fireEvent.pointerMove(svg, { clientX: 250, clientY: rowY('Overhead press') })
    // Overhead press is already on push day, so the thread hangs loose.
    expect(within(svg).getByText('Already on this day')).toBeInTheDocument()
    fireEvent.pointerMove(svg, { clientX: 500, clientY: 10 })
    expect(within(svg).getByText('Drop on a lift')).toBeInTheDocument()
    fireEvent.pointerMove(svg, { clientX: 250, clientY: rowY('Back squat') })
    expect(place(/^Back squat, Push day/)).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(place(/^Bench press, Push day/)).toBeInTheDocument()
    fireEvent.pointerDown(grab(), { pointerId: 1 })
    fireEvent.pointerMove(svg, { clientX: 250, clientY: rowY('Back squat') })
    fireEvent.pointerUp(svg)
    expect(place(/^Back squat, Push day/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('takes the coach’s draft, adds its new lifts, and starts it on Monday with Undo', async () => {
    renderPlan()
    await screen.findByText('Next week')
    await userEvent.click(screen.getByRole('button', { name: 'Ask the coach' }))
    expect(await screen.findByText('Short and even.')).toBeInTheDocument()
    expect(place(/^Machine chest press, Upper.*New to you/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Start this on Monday' }))
    expect(await screen.findByText('Push, pull, legs | Two days 2027-01-04')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Two days starts on Mon 4 Jan', expect.anything())
    const [, options] = vi.mocked(toast).mock.lastCall ?? []
    ;(options as unknown as { action: { onClick: () => void } }).action.onClick()
    expect(await screen.findByText('Push, pull, legs |')).toBeInTheDocument()
  })

  it('asks before the coach plans around a body area that isn’t recorded', async () => {
    renderPlan()
    fireEvent.change(await screen.findByLabelText('Anything else for the coach'), {
      target: { value: 'help me rehab my knee' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ask the coach' }))
    expect(draftRoutine).not.toHaveBeenCalled()
    const ask = within(screen.getByRole('group', { name: 'About your knee' }))
    await userEvent.click(ask.getByRole('button', { name: /^Avoid/ }))
    expect(await screen.findByText(/Left out Back squat: loads your knee/)).toBeInTheDocument()
    expect(draftRoutine.mock.calls[0]?.[0].injuries).toContainEqual({
      area: 'knee',
      side: 'both',
      level: 'avoid',
    })
  })

  it('checks first before using a lift that loads an avoided area', async () => {
    renderPlan()
    fireEvent.change(await screen.findByLabelText('Anything else for the coach'), {
      target: { value: 'my knee hurts' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ask the coach' }))
    await userEvent.click(screen.getByRole('button', { name: /^Avoid/ }))
    await screen.findByText('Short and even.')
    await userEvent.click(screen.getByRole('button', { name: 'Back to my plan' }))
    await userEvent.click(place(/^Romanian deadlift, Leg day/))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /^Goblet squat/ }),
    )
    const check = within(screen.getByRole('dialog', { name: 'Check first' }))
    await userEvent.click(check.getByRole('button', { name: 'Use it anyway, start light' }))
    expect(place(/^Goblet squat, Leg day/)).toBeInTheDocument()
  })

  it('says how to begin when there is no plan yet', async () => {
    render(
      <FitnessStore start="empty">
        <FitnessPlanDesktopScreen />
      </FitnessStore>,
    )
    expect(await screen.findByText(/^No plan yet\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start this on Monday' })).toBeDisabled()
  })
})
