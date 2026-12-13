import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessPlanScreen } from './fitness-plan.screen'

const renderPlan = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <FitnessPlanScreen />
    </FitnessStore>,
  )

describe('FitnessPlanScreen', () => {
  it('shows the routine day by day', async () => {
    renderPlan()
    expect(await screen.findByRole('heading', { name: 'Push, pull, legs' })).toBeInTheDocument()
    expect(screen.getByText(/Get stronger · 3 days a week · Week 6/)).toBeInTheDocument()
    const push = screen.getByRole('region', { name: 'Push day' })
    expect(within(push).getByText('Bench press')).toBeInTheDocument()
    expect(within(push).getAllByText('Go easy: shoulder').length).toBeGreaterThan(0)
    expect(screen.getByRole('region', { name: 'Leg day' })).toBeInTheDocument()
  })

  it('says it is not medical advice', async () => {
    renderPlan()
    expect(await screen.findByText(/not medical advice/)).toBeInTheDocument()
  })

  it('explains what happens with no routine and offers the coach', async () => {
    renderPlan('empty')
    expect(await screen.findByText('No routine yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Build with the coach' })).toBeInTheDocument()
  })

  it('opens the coach to rebuild the routine', async () => {
    renderPlan()
    fireEvent.click(await screen.findByRole('button', { name: 'Rebuild with the coach' }))
    expect(await screen.findByRole('dialog', { name: 'Build with the coach' })).toBeInTheDocument()
  })
})
