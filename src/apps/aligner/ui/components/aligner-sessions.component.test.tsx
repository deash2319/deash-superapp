import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlignerSessions } from './aligner-sessions.component'

const now = new Date(2026, 11, 12, 12, 0)

const segment = (
  kind: 'in' | 'out',
  fromHour: number,
  toHour: number,
  extra: { breakId?: string; isLive?: boolean } = {},
) => ({
  kind,
  from: new Date(2026, 11, 12, fromHour),
  to: new Date(2026, 11, 12, toHour),
  breakId: extra.breakId ?? null,
  isLive: extra.isLive ?? false,
})

it('says when nothing was tracked', () => {
  render(<AlignerSessions segments={[]} now={now} onEdit={vi.fn()} />)
  expect(screen.getByText('Nothing tracked on this day.')).toBeInTheDocument()
})

it('lists the stretches newest first, with how long each lasted', () => {
  const segments = [segment('in', 0, 8), segment('out', 8, 9, { breakId: 'b1' })]
  render(<AlignerSessions segments={segments} now={now} onEdit={vi.fn()} />)
  const rows = screen.getAllByRole('listitem')
  expect(rows[0]).toHaveTextContent(/^Out.*1h 00m$/)
  expect(rows[1]).toHaveTextContent(/^Worn.*8h 00m$/)
})

it('lets a finished time out be edited', () => {
  const onEdit = vi.fn()
  const out = segment('out', 8, 9, { breakId: 'b1' })
  render(<AlignerSessions segments={[segment('in', 0, 8), out]} now={now} onEdit={onEdit} />)
  fireEvent.click(screen.getByRole('button', { name: /^Out/ }))
  expect(onEdit).toHaveBeenCalledWith(out)
  expect(screen.queryByRole('button', { name: /^Worn/ })).not.toBeInTheDocument()
})

it('shows a stretch still going on as ending now, and does not offer to edit it', () => {
  const live = segment('out', 11, 12, { breakId: 'b1', isLive: true })
  render(<AlignerSessions segments={[live]} now={now} onEdit={vi.fn()} />)
  expect(screen.getByText(/– now$/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('offers no edits when there is nothing to edit with, as when viewing only', () => {
  const out = segment('out', 8, 9, { breakId: 'b1' })
  render(<AlignerSessions segments={[segment('in', 0, 8), out]} now={now} />)
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
