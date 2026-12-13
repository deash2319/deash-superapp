import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerWeekChart } from './aligner-week-chart.component'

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
