import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { DinnerCounts } from '../../domain/wedding-dinner.entity'
import { paxLine, WeddingPaxMeter } from './wedding-pax-meter.component'

const counts: DinnerCounts = {
  headcount: 172,
  in: 175,
  maybe: 12,
  out: 20,
  saidNo: 3,
  bySide: { deon: 70, ash: 95, both: 7 },
  withMaybes: 183,
}

describe('paxLine', () => {
  it('says how the headcount stands against the limit', () => {
    expect(paxLine(10, null)).toMatch(/Set the dinner limit/)
    expect(paxLine(179, 180)).toBe('1 seat left')
    expect(paxLine(150, 180)).toBe('30 seats left')
    expect(paxLine(180, 180)).toBe('Exactly full')
    expect(paxLine(192, 180)).toBe('12 over the limit')
  })
})

it('shows the headcount, the bar, the split by side and the maybes', () => {
  render(<WeddingPaxMeter counts={counts} limit={180} onSaveLimit={vi.fn()} />)
  const meter = screen.getByRole('region', { name: 'Dinner headcount' })
  expect(meter).toHaveTextContent('172of 180 at dinner')
  expect(meter).toHaveTextContent('8 seats left')
  expect(meter).toHaveTextContent(
    'Deon 70 · Ash 95 · Both 7 · 183 if the whole waitlist comes · 3 said no',
  )
  expect(screen.getByRole('meter', { name: 'Dinner seats taken' })).toHaveAttribute(
    'aria-valuenow',
    '172',
  )
})

it('sets the limit, turning down anything that is not a number of people', async () => {
  const onSaveLimit = vi.fn(async () => true)
  render(<WeddingPaxMeter counts={counts} limit={null} onSaveLimit={onSaveLimit} />)
  expect(screen.queryByRole('meter')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Set limit' }))
  const input = screen.getByLabelText('How many people the dinner takes')
  fireEvent.change(input, { target: { value: 'lots' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter a number of people')
  expect(onSaveLimit).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: '180' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(onSaveLimit).toHaveBeenCalledWith(180))
  await vi.waitFor(() =>
    expect(screen.queryByLabelText('How many people the dinner takes')).not.toBeInTheDocument(),
  )
})

it('keeps the form open when the save fails, and closes on Cancel', async () => {
  const onSaveLimit = vi.fn(async () => false)
  render(<WeddingPaxMeter counts={counts} limit={180} onSaveLimit={onSaveLimit} />)
  fireEvent.click(screen.getByRole('button', { name: 'Change limit' }))
  expect(screen.getByLabelText('How many people the dinner takes')).toHaveValue('180')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(onSaveLimit).toHaveBeenCalledWith(180))
  expect(screen.getByLabelText('How many people the dinner takes')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByLabelText('How many people the dinner takes')).not.toBeInTheDocument()
})
