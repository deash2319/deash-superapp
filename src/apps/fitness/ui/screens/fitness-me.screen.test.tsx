import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessMeScreen, injuryName } from './fitness-me.screen'

describe('injuryName', () => {
  it('names the side and the area', () => {
    expect(injuryName({ area: 'shoulder', side: 'left' })).toBe('Left shoulder')
    expect(injuryName({ area: 'knee', side: 'both' })).toBe('Knee (both sides)')
  })
})

const renderMe = () =>
  render(
    <FitnessStore start="sample">
      <FitnessMeScreen />
    </FitnessStore>,
  )

describe('FitnessMeScreen', () => {
  it('shows body weight, maxes and injuries', async () => {
    renderMe()
    const weight = await screen.findByRole('region', { name: 'Body weight' })
    expect(within(weight).getByText('72.4 kg')).toBeInTheDocument()
    const maxes = screen.getByRole('region', { name: '3-rep maxes' })
    expect(within(maxes).getByText('90 kg × 3')).toBeInTheDocument()
    expect(within(maxes).getByText(/about 99 kg for one/)).toBeInTheDocument()
    const injuries = screen.getByRole('region', { name: 'Injuries' })
    expect(within(injuries).getByText('Left shoulder')).toBeInTheDocument()
    expect(
      within(injuries).getByText('Go easy · Twinges on wide-grip pressing'),
    ).toBeInTheDocument()
  })

  it('opens the sheets to add and edit', async () => {
    renderMe()
    const maxes = await screen.findByRole('region', { name: '3-rep maxes' })
    fireEvent.click(within(maxes).getByRole('button', { name: /^Back squat/ }))
    expect(await screen.findByRole('dialog', { name: 'Edit max' })).toBeInTheDocument()
  })

  it('opens the injury sheet', async () => {
    renderMe()
    const injuries = await screen.findByRole('region', { name: 'Injuries' })
    fireEvent.click(within(injuries).getByRole('button', { name: 'Add' }))
    expect(await screen.findByRole('dialog', { name: 'Add an injury' })).toBeInTheDocument()
  })

  it('says what is missing when nothing is recorded yet', async () => {
    render(
      <FitnessStore start="empty">
        <FitnessMeScreen />
      </FitnessStore>,
    )
    expect(await screen.findByText('None recorded.')).toBeInTheDocument()
    expect(screen.getByText('Add your weight so calories can be estimated.')).toBeInTheDocument()
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument()
  })
})

it('offers feedback about each Gym tab', async () => {
  renderMe()
  fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Today',
    'History',
    'Plan',
    'Me',
  ])
})
