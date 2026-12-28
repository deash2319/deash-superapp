import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HubWeekBars, type WeekBarsDay } from './hub-week-bars'
import { HubWidgetProvider } from './hub-widget.provider'
import type { WidgetOptions } from './hub-widget.entity'

const days: WeekBarsDay[] = [
  { day: '2026-12-26', own: null, other: 500 },
  { day: '2026-12-27', own: 0, other: null },
  { day: '2026-12-28', own: 250, other: 1000 },
]

const setup = (options: WidgetOptions = {}, otherName: string | null = 'Alex') => {
  const setOptions = vi.fn()
  const view = render(
    <HubWidgetProvider value={{ options, setOptions, openSettings: vi.fn() }}>
      <HubWeekBars
        title="Workouts"
        appSlug="fitness"
        days={days}
        otherName={otherName}
        emptyWords="no workout"
        zeroWords="no estimate"
      />
    </HubWidgetProvider>,
  )
  const heights = () =>
    [...view.container.querySelectorAll<HTMLElement>('.hub-bar')].map((bar) => bar.style.height)
  return { setOptions, heights }
}

describe('HubWeekBars', () => {
  it('shows only your own bars at first, measured against each other', () => {
    const { heights } = setup()
    expect(heights()).toEqual(['0%', '0%', '100%'])
    expect(screen.getByRole('button', { name: 'Today: you, 250 kcal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sat 26 Dec: you, no workout' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sun 27 Dec: you, no estimate' })).toBeInTheDocument()
  })

  it('keeps the choice to show the other person with the widget', async () => {
    const { setOptions } = setup()
    const toggle = screen.getByRole('switch', { name: 'Show Alex' })
    expect(toggle).not.toBeChecked()
    await userEvent.click(toggle)
    expect(setOptions).toHaveBeenCalledWith({ showOther: true })
  })

  it('lays the other person’s bars over yours on one scale, with a key', () => {
    const { heights } = setup({ showOther: true })
    expect(heights()).toEqual(['0%', '50%', '0%', '0%', '25%', '100%'])
    expect(screen.getByRole('switch', { name: 'Show Alex' })).toBeChecked()
    expect(screen.getByText('You')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Today: you, 250 kcal; Alex, 1,000 kcal' }),
    ).toBeInTheDocument()
  })

  it('reads out the day that is pointed at or focused', async () => {
    setup({ showOther: true })
    expect(screen.getByText('250 kcal')).toBeInTheDocument()
    await userEvent.hover(screen.getByRole('button', { name: /^Sat 26 Dec/ }))
    expect(screen.getByText('no workout')).toBeInTheDocument()
    await userEvent.unhover(screen.getByRole('button', { name: /^Sat 26 Dec/ }))
    expect(screen.getByText('250 kcal')).toBeInTheDocument()
  })

  it('has nobody to show when there is no other person', () => {
    setup({ showOther: true }, null)
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open/ })).toHaveAttribute('href', '/fitness')
  })
})
