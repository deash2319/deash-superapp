import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlignerTrayCount } from './aligner-tray-count.component'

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

it('shows the total and how many trays are done and to go', () => {
  render(<AlignerTrayCount treatment={treatment} onChange={vi.fn()} />)
  expect(screen.getByText('23')).toBeInTheDocument()
  expect(screen.getByText('9 done · 13 to go')).toBeInTheDocument()
})

it('adds or removes one tray', () => {
  const onChange = vi.fn()
  render(<AlignerTrayCount treatment={treatment} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'One tray more' }))
  fireEvent.click(screen.getByRole('button', { name: 'One tray fewer' }))
  expect(onChange.mock.calls).toEqual([[1], [-1]])
})

it('cannot go below the tray in use', () => {
  render(<AlignerTrayCount treatment={{ ...treatment, totalTrays: 10 }} onChange={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'One tray fewer' })).toBeDisabled()
})

it('shows the count without the buttons when it cannot be changed', () => {
  render(<AlignerTrayCount treatment={treatment} />)
  expect(screen.getByText('9 done · 13 to go')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('is headed Total trays, under the tray list', () => {
  render(<AlignerTrayCount treatment={treatment} />)
  expect(screen.getByRole('heading', { level: 3, name: 'Total trays' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
