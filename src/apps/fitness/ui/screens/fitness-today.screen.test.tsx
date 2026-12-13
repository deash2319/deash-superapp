import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessTodayScreen } from './fitness-today.screen'

const renderToday = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <FitnessTodayScreen />
    </FitnessStore>,
  )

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

  it('opens the cardio sheet', async () => {
    renderToday()
    fireEvent.click(await screen.findByRole('button', { name: 'Log cardio' }))
    expect(await screen.findByRole('dialog', { name: 'Log cardio' })).toBeInTheDocument()
  })
})
