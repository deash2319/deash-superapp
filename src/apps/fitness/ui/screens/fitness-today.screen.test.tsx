import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockFitnessContainer } from '../../server/fitness.container'
import { FitnessStore } from '../components/fitness-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
import { FitnessTodayScreen } from './fitness-today.screen'

const renderToday = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <FitnessTodayScreen />
    </FitnessStore>,
  )

// Sets waiting to be saved are kept in the browser; each test starts with none.
beforeEach(() => localStorage.clear())

describe('FitnessTodayScreen', () => {
  it('shows the routine week and the workout in progress', async () => {
    renderToday()
    expect(await screen.findByText('Push, pull, legs · Week 6')).toBeInTheDocument()
    const workout = screen.getByRole('region', { name: 'Push day' })
    const bench = within(workout).getByRole('region', { name: 'Bench press' })
    expect(within(bench).getAllByText('62.5 × 8')).toHaveLength(2)
    expect(within(bench).getByText('Go easy: shoulder')).toBeInTheDocument()
  })

  it('logs a set and starts the rest timer', async () => {
    renderToday()
    const bench = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.click(within(bench).getByRole('button', { name: /^Log set 3/ }))
    await vi.waitFor(() => expect(within(bench).getAllByText('62.5 × 8')).toHaveLength(3))
    expect(screen.getByRole('timer', { name: 'Rest' })).toBeInTheDocument()
  })

  it('keeps one exercise open and folds the rest, which open when tapped', async () => {
    renderToday()
    const workout = await screen.findByRole('region', { name: 'Push day' })
    const bench = within(workout).getByRole('region', { name: 'Bench press' })
    expect(within(bench).getByRole('button', { name: /^Log set 3/ })).toBeInTheDocument()
    const fold = within(workout).getByRole('button', { name: /^Overhead press/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(fold)
    const press = within(workout).getByRole('region', { name: 'Overhead press' })
    expect(within(press).getByRole('button', { name: /^Log set 1/ })).toBeInTheDocument()
    expect(within(workout).getByRole('button', { name: /^Bench press/ })).toHaveTextContent(
      '2 sets · best 62.5 × 8',
    )
  })

  it("changes the rest's length with a chip and remembers it for that lift", async () => {
    renderToday()
    const bench = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.click(within(bench).getByRole('button', { name: /^Log set 3/ }))
    const timer = screen.getByRole('timer', { name: 'Rest' })
    fireEvent.click(within(timer).getByRole('button', { name: '3:00' }))
    expect(within(timer).getByRole('button', { name: '3:00' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(within(timer).getByRole('button', { name: 'Skip' }))
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(within(bench).getByRole('button', { name: 'Log set 4 · 3:00 rest' })).toBeInTheDocument()
  })

  it('will not finish while sets are still on the phone, and says why', async () => {
    const app = createMockFitnessContainer('sample', new Date())
    vi.spyOn(app, 'logSet').mockRejectedValue(new TypeError('Failed to fetch'))
    render(
      <FitnessStore app={app} initial={await app.getOverview()}>
        <FitnessTodayScreen />
      </FitnessStore>,
    )
    const bench = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.click(within(bench).getByRole('button', { name: /^Log set 3/ }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'No signal: 1 change kept on this phone',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Some sets are still on this phone. Finish once you have signal.',
      ),
    )
    expect(screen.getByRole('region', { name: 'Push day' })).toBeInTheDocument()
  })

  it('keeps a set while signed out, with a way to sign in', async () => {
    const app = createMockFitnessContainer('sample', new Date())
    vi.spyOn(app, 'logSet').mockResolvedValue({ ok: false, error: 'signed-out' })
    render(
      <FitnessStore app={app} initial={await app.getOverview()}>
        <FitnessTodayScreen />
      </FitnessStore>,
    )
    const bench = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.click(within(bench).getByRole('button', { name: /^Log set 3/ }))
    await vi.waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('You are signed out: 1 change kept'),
    )
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login?next=/fitness',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Some sets are still on this phone. Sign in, then finish.',
      ),
    )
  })

  it('asks when a forgotten workout ended, starting at its last set', async () => {
    const app = createMockFitnessContainer('sample', new Date())
    const overview = await app.getOverview()
    const open = overview.workouts.find((workout) => workout.endedAt === null)!
    const startedAt = new Date(2026, 0, 5, 18, 0)
    const lastSet = new Date(2026, 0, 5, 18, 50)
    const finishWorkout = vi.spyOn(app, 'finishWorkout')
    render(
      <FitnessStore
        app={app}
        initial={{
          ...overview,
          workouts: overview.workouts.map((each) =>
            each === open ? { ...open, startedAt } : each,
          ),
          liftSets: overview.liftSets.map((each) =>
            each.workoutId === open.id ? { ...each, doneAt: lastSet } : each,
          ),
        }}
      >
        <FitnessTodayScreen />
      </FitnessStore>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }))
    const sheet = await screen.findByRole('dialog', { name: 'When did this workout end?' })
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2026-01-05')
    expect(within(sheet).getByLabelText('Time')).toHaveValue('18:50')
    expect(finishWorkout).not.toHaveBeenCalled()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save this time' }))
    await vi.waitFor(() => expect(finishWorkout).toHaveBeenCalledWith(open.id, lastSet))
  })

  it('undoes the last set', async () => {
    renderToday()
    const bench = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.click(within(bench).getByRole('button', { name: 'Undo last set' }))
    await vi.waitFor(() => expect(within(bench).getAllByText('62.5 × 8')).toHaveLength(1))
  })

  it('finishes the workout and offers the next routine day', async () => {
    renderToday()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }))
    const next = await screen.findByRole('region', { name: 'Next workout' })
    expect(within(next).getByRole('heading', { name: 'Pull day' })).toBeInTheDocument()
    fireEvent.click(within(next).getByRole('button', { name: 'Start pull day' }))
    expect(await screen.findByRole('region', { name: 'Barbell row' })).toBeInTheDocument()
  })

  it('discards the workout after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderToday()
    fireEvent.click(await screen.findByRole('button', { name: 'Discard workout' }))
    expect(await screen.findByRole('region', { name: 'Next workout' })).toBeInTheDocument()
  })

  it('adds another exercise to the workout', async () => {
    renderToday()
    fireEvent.click(await screen.findByRole('button', { name: 'Add exercise' }))
    const list = await screen.findByRole('list', { name: 'Exercises' })
    fireEvent.click(within(list).getByRole('button', { name: /^Deadlift/ }))
    expect(await screen.findByRole('region', { name: 'Deadlift' })).toBeInTheDocument()
  })

  it('starts an empty workout with no routine', async () => {
    renderToday('empty')
    expect(screen.queryByRole('region', { name: 'Next workout' })).not.toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Start an empty workout' }))
    expect(await screen.findByRole('region', { name: 'Workout' })).toBeInTheDocument()
  })

  it('offers a workout for today from the coach when none is in progress', async () => {
    renderToday('empty')
    fireEvent.click(await screen.findByRole('button', { name: 'Ask the coach for today' }))
    expect(await screen.findByRole('dialog', { name: "Today's workout" })).toBeInTheDocument()
  })

  it('opens the cardio sheet', async () => {
    renderToday()
    fireEvent.click(await screen.findByRole('button', { name: 'Log cardio' }))
    expect(await screen.findByRole('dialog', { name: 'Log cardio' })).toBeInTheDocument()
  })
})
