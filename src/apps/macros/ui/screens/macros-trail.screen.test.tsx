import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MacrosTrailScreen } from './macros-trail.screen'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => null }))
vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 20))
})
afterAll(() => vi.useRealTimers())

const renderTrail = (day?: string) => {
  const onChanged = vi.fn()
  render(
    <MacrosTrailScreen
      start="sample"
      tabs={<span>tabs</span>}
      judge={{
        netOf: (one) => (one === '2026-12-30' || one === '2026-12-27' ? null : -200),
        isLeftOut: (one) => one === '2026-12-27',
        needsLook: (one) => one === '2026-12-27',
        questionFor: (one) => (one === '2026-12-27' ? <p>Was that everything?</p> : null),
      }}
      trainingHref="/health/history/training"
      day={day}
      onChanged={onChanged}
    />,
  )
  return onChanged
}

describe('MacrosTrailScreen', () => {
  it('lists days newest first by week, with what each comes to', async () => {
    renderTrail()
    const week = within(await screen.findByRole('region', { name: 'Week of 28 Dec' }))
    expect(week.getByText('400 under')).toBeInTheDocument()
    const rows = week.getAllByRole('button')
    expect(rows[0]).toHaveTextContent('30Today')
    expect(rows[0]).toHaveTextContent('so far')
    expect(rows[1]).toHaveTextContent('200 under')
    expect(screen.getByRole('region', { name: 'Picked day' })).toHaveTextContent('Today')
  })

  it('gives each meal a column, with no times, and tells only food from drink', async () => {
    renderTrail('2026-12-29')
    const week = within(await screen.findByRole('region', { name: 'Week of 28 Dec' }))
    expect(week.getByText('Breakfast')).toBeInTheDocument()
    expect(week.getByText('Snack')).toBeInTheDocument()
    expect(week.queryByText(/\d ?[ap]m/i)).not.toBeInTheDocument()
    const day = within(screen.getByRole('region', { name: 'Picked day' }))
    expect(day.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual([
      'Breakfast',
      'Lunch',
      'Dinner',
      'Snack',
    ])
    expect(day.queryByText(/\d ?[ap]m/i)).not.toBeInTheDocument()
    expect(screen.getByText('Food')).toBeInTheDocument()
    expect(screen.getByText('Drink')).toBeInTheDocument()
    expect(screen.queryByText('Bowl')).not.toBeInTheDocument()
  })

  it('compares weeks by the average of the days counted, beside the total', async () => {
    renderTrail()
    const week = within(await screen.findByRole('region', { name: 'Week of 21 Dec' }))
    expect(week.getByText('1,200 under')).toBeInTheDocument()
    expect(week.getAllByText('200 under a day')).toHaveLength(1)
    expect(week.getByText('6 of 7 days counted')).toBeInTheDocument()
    expect(week.getByRole('button', { name: /^27/ })).toHaveTextContent('Left out')
  })

  it('marks a meal of the picked day skipped, in its column too, and takes it back', async () => {
    const onChanged = renderTrail()
    const day = within(await screen.findByRole('region', { name: 'Picked day' }))
    await userEvent.click(day.getByRole('button', { name: 'Mark skipped: dinner' }))
    const today = within(screen.getByRole('region', { name: 'Days' })).getByRole('button', {
      name: /^30/,
    })
    expect(today).toHaveTextContent('Skipped')
    expect(onChanged).toHaveBeenCalledTimes(1)
    await userEvent.click(day.getByRole('button', { name: 'Undo: dinner skipped' }))
    expect(today).not.toHaveTextContent('Skipped')
  })

  it('opens a day, and a meal of it to fix', async () => {
    const onChanged = renderTrail('2026-12-29')
    const day = within(await screen.findByRole('region', { name: 'Picked day' }))
    await userEvent.click(day.getByRole('button', { name: /Kaya toast, kopi/ }))
    const sheet = screen.getByRole('dialog', { name: 'Edit food' })
    expect(sheet).toHaveAttribute('data-placement', 'right')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    expect(onChanged).toHaveBeenCalled()
  })

  it('adds food to the day picked', async () => {
    renderTrail('2026-12-28')
    const day = within(await screen.findByRole('region', { name: 'Picked day' }))
    await userEvent.click(day.getByRole('button', { name: 'Add food' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('finds meals by name and by kind of food, saying how many', async () => {
    renderTrail()
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search meals' }), {
      target: { value: 'chicken rice' },
    })
    expect(screen.getByRole('status')).toHaveTextContent('4 meals, about 2,440 kcal')
    await userEvent.click(screen.getByRole('button', { name: 'Fruit' }))
    expect(screen.getByRole('status')).toHaveTextContent('0 meals')
  })

  it('shows only the days that need a look, with the question', async () => {
    renderTrail()
    await userEvent.click(await screen.findByRole('button', { name: 'Needs a look' }))
    const days = within(screen.getByRole('region', { name: 'Days' }))
    await userEvent.click(days.getByRole('button', { name: /^27/ }))
    expect(screen.getByText('Was that everything?')).toBeInTheDocument()
    expect(days.queryByRole('button', { name: /^28/ })).not.toBeInTheDocument()
  })
})
