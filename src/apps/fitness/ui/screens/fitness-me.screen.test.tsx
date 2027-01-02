import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { FitnessStore } from '../components/fitness-store.component'
import { createMockFitnessContainer } from '../../server/fitness.container'
import { injuryName } from '../../domain/fitness-injury.entity'
import { FitnessMeScreen } from './fitness-me.screen'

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
    const squat = within(maxes).getByRole('button', { name: /^Back squat/ })
    expect(squat).toHaveTextContent('90 kg')
    expect(squat).toHaveTextContent(/about 9\d(\.5)? kg now/)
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

  it('lists a lift that was only ever logged, and opens it to type a max', async () => {
    const app = createMockFitnessContainer('sample', new Date())
    await app.deleteRepMax('max-barbell_row')
    render(
      <FitnessStore app={app}>
        <FitnessMeScreen />
      </FitnessStore>,
    )
    const maxes = await screen.findByRole('region', { name: '3-rep maxes' })
    fireEvent.click(within(maxes).getByRole('button', { name: /^Barbell row/ }))
    expect(await screen.findByRole('dialog', { name: 'Add a max' })).toBeInTheDocument()
    expect(screen.getByLabelText('Exercise')).toHaveDisplayValue('Barbell row')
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
    'Friends',
    'Me',
  ])
})

it('has no Appearance card: the sun and moon pill picks light or dark', async () => {
  localStorage.setItem('theme:fitness', 'dark')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="fitness" themeServer={themeServer}>
      <FitnessStore start="sample">
        <FitnessMeScreen />
      </FitnessStore>
    </AppTheme>,
  )
  expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0)
  expect(screen.queryByRole('heading', { name: 'Appearance' })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Follow my phone' })).not.toBeInTheDocument()
  localStorage.clear()
})

it('offers rest alerts on this phone, for when the screen is off', async () => {
  render(
    <FitnessStore start="sample">
      <FitnessMeScreen />
    </FitnessStore>,
  )
  expect(
    await screen.findByText(/Get a buzz on this phone when a rest between sets ends/),
  ).toBeInTheDocument()
})
