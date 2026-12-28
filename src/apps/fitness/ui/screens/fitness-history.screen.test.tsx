import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessHistoryScreen } from './fitness-history.screen'

const renderHistory = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <FitnessHistoryScreen />
    </FitnessStore>,
  )

describe('FitnessHistoryScreen', () => {
  it('lists finished workouts, newest first, without the one in progress', async () => {
    renderHistory()
    const list = await screen.findByRole('list', { name: 'Workouts' })
    const rows = within(list).getAllByRole('button')
    expect(rows[0]).toHaveTextContent('Run')
    expect(within(list).queryByRole('button', { name: /^Push day.*Today/ })).not.toBeInTheDocument()
  })

  it('charts the bench press top sets rising', async () => {
    renderHistory()
    const progress = await screen.findByRole('region', { name: 'Progress' })
    expect(within(progress).getByText(/Bench press: 52.5 kg to 60 kg/)).toBeInTheDocument()
  })

  it('switches the chart to another lift', async () => {
    renderHistory()
    const progress = await screen.findByRole('region', { name: 'Progress' })
    fireEvent.change(within(progress).getByLabelText('Top set for'), {
      target: { value: 'ex-squat' },
    })
    expect(within(progress).getByText(/^Back squat:/)).toBeInTheDocument()
  })

  it('opens a workout', async () => {
    renderHistory()
    const list = await screen.findByRole('list', { name: 'Workouts' })
    fireEvent.click(within(list).getByRole('button', { name: /^Run/ }))
    expect(await screen.findByRole('dialog', { name: 'Run' })).toBeInTheDocument()
  })

  it('says when there is nothing yet', async () => {
    renderHistory('empty')
    expect(await screen.findByText('No workouts yet')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument()
  })
})
