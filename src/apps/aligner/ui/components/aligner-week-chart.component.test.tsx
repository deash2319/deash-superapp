import { formatDay } from '../../domain/aligner-day.entity'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerWeekChart, plotHeight } from './aligner-week-chart.component'

const now = new Date(2026, 11, 12, 12, 0)

const treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: new Date(2026, 9, 1),
  trayStartedAt: new Date(2026, 11, 9),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const breakOn = (day: number) => ({
  id: `b${day}`,
  treatmentId: 't1',
  startedAt: new Date(2026, 11, day, 9, 0),
  endedAt: new Date(2026, 11, day, 12, 0),
})

it('shows a bar for each of the last seven days', () => {
  render(<AlignerWeekChart treatment={treatment} breaks={[]} now={now} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(7)
})

it('labels each bar with the hours worn, today so far last', () => {
  render(<AlignerWeekChart treatment={treatment} breaks={[breakOn(10)]} now={now} />)
  const labels = screen.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'))
  expect(labels[0]).toMatch(/24h 00m$/)
  expect(labels[4]).toMatch(/21h 00m$/)
  expect(labels[6]).toMatch(/12h 00m$/)
})

it('names the goal the dashed line stands for', () => {
  render(<AlignerWeekChart treatment={treatment} breaks={[]} now={now} />)
  expect(screen.getByText('Dashed line: your 22h goal')).toBeInTheDocument()
})

it('puts the goal line at the same height as a bar that just meets the goal', () => {
  // 10 Dec: 21h worn, an hour short of the 22h goal.
  render(<AlignerWeekChart treatment={treatment} breaks={[breakOn(10)]} now={now} />)
  const line = screen.getByTestId('aligner-goal-line')
  const bars = screen.getAllByRole('listitem').map((item) => item.firstElementChild as HTMLElement)
  expect(parseFloat(line.style.bottom)).toBeCloseTo(parseFloat(plotHeight(22 * 60)), 3)
  expect(bars[0]!.style.height).toBe(plotHeight(24 * 60))
  // The short day sits below the line, measured against the same plot.
  expect(parseFloat(bars[4]!.style.height)).toBeLessThan(parseFloat(line.style.bottom))
})

it('keeps the day names out of the plot the bars are measured in', () => {
  render(<AlignerWeekChart treatment={treatment} breaks={[]} now={now} />)
  const plot = screen.getByTestId('aligner-week-plot')
  expect(plot.textContent).toBe('')
})

it('never draws a bar taller than the day', () => {
  expect(plotHeight(30 * 60)).toBe('100%')
  expect(plotHeight(-5)).toBe('0%')
})

it('shows the seven days up to an end day, with their dates', () => {
  render(
    <AlignerWeekChart treatment={treatment} breaks={[]} now={now} endDay={new Date(2026, 10, 7)} />,
  )
  const bars = screen.getAllByRole('listitem', { name: /:/ })
  expect(bars).toHaveLength(7)
  expect(bars[0]?.getAttribute('aria-label')).toMatch(
    new RegExp(`^${formatDay(new Date(2026, 10, 1))}:`),
  )
  expect(screen.getByText(/ to /)).toBeInTheDocument()
})

it('gives no date line for the last seven days', () => {
  render(<AlignerWeekChart treatment={treatment} breaks={[]} now={now} />)
  expect(screen.queryByText(/ to /)).not.toBeInTheDocument()
})
