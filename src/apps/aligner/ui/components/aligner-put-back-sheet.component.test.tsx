import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { toDateKey, toTimeKey } from '../../domain/aligner-day.entity'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import type { BreakSheetTarget } from './aligner-break-sheet.component'
import { AlignerPutBackSheet, asksWhenBackIn } from './aligner-put-back-sheet.component'
import { AlignerStore } from './aligner-store.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const MINUTE_MS = 60_000

/** The sheet over a finished sample break, with the break's saved back-in time shown beside it. */
const Harness = ({ onClose }: { onClose: () => void }) => {
  const { data } = useAlignerStore()
  const [target] = useState<BreakSheetTarget | null>(() => {
    const outBreak = data.breaks.find(
      ({ startedAt, endedAt }) =>
        endedAt !== null && endedAt.getTime() - startedAt.getTime() >= 30 * MINUTE_MS,
    )
    return outBreak?.endedAt
      ? { id: outBreak.id, startedAt: outBreak.startedAt, endedAt: outBreak.endedAt }
      : null
  })
  const saved = data.breaks.find(({ id }) => id === target?.id)?.endedAt
  return (
    <>
      <p>Back in at {saved ? `${toDateKey(saved)} ${toTimeKey(saved)}` : 'none'}</p>
      <AlignerPutBackSheet target={target} onClose={onClose} />
    </>
  )
}

const renderSheet = async () => {
  const onClose = vi.fn()
  render(
    <AlignerStore start="sample">
      <Harness onClose={onClose} />
    </AlignerStore>,
  )
  const savedText = (await screen.findByText(/^Back in at /)).textContent ?? ''
  return { onClose, savedText }
}

const input = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

/** Moves the date and time fields to a time this many minutes from the one they start at. */
const moveBy = (minutes: number) => {
  const current = new Date(`${input('toDate').value}T${input('toTime').value}`)
  const moved = new Date(current.getTime() + minutes * MINUTE_MS)
  fireEvent.change(input('toDate'), { target: { value: toDateKey(moved) } })
  fireEvent.change(input('toTime'), { target: { value: toTimeKey(moved) } })
  return moved
}

beforeEach(() => {
  toast.mockClear()
})

it('asks only after a break of more than 3 hours', () => {
  const startedAt = new Date(2026, 11, 22, 8)
  const after = (minutes: number) => ({
    startedAt,
    endedAt: new Date(startedAt.getTime() + minutes * MINUTE_MS),
  })
  expect([
    asksWhenBackIn(after(179)),
    asksWhenBackIn(after(180)),
    asksWhenBackIn(after(181)),
  ]).toEqual([false, false, true])
})

it('starts at the time just saved and says how long they were out', async () => {
  await renderSheet()
  expect(screen.getByRole('dialog', { name: 'When did you put them back in?' })).toHaveTextContent(
    /They were out for .+\. Pick the time if you forgot to tap\./,
  )
})

it('just now saves nothing more', async () => {
  const { onClose, savedText } = await renderSheet()
  fireEvent.click(screen.getByRole('button', { name: 'Just now' }))
  expect(onClose).toHaveBeenCalled()
  expect(toast).not.toHaveBeenCalled()
  expect(screen.getByText(savedText)).toBeInTheDocument()
})

it('saves an earlier time', async () => {
  const { onClose } = await renderSheet()
  const earlier = moveBy(-10)
  fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
  expect(
    await screen.findByText(`Back in at ${toDateKey(earlier)} ${toTimeKey(earlier)}`),
  ).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Saved')
  expect(onClose).toHaveBeenCalled()
})

it('refuses a time before they came out', async () => {
  const { onClose, savedText } = await renderSheet()
  fireEvent.change(input('toDate'), { target: { value: '2020-01-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Back in needs to be after')
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByText(savedText)).toBeInTheDocument()
})

it('refuses a time still to come', async () => {
  const { onClose } = await renderSheet()
  moveBy(1)
  fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('That time is still to come.')
  expect(onClose).not.toHaveBeenCalled()
})

it('needs the date and time filled in', async () => {
  await renderSheet()
  fireEvent.change(input('toTime'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Please fill in the date and time.')
})

it('closing keeps the saved time', async () => {
  const { onClose, savedText } = await renderSheet()
  moveBy(-10)
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(onClose).toHaveBeenCalled()
  expect(toast).not.toHaveBeenCalled()
  expect(screen.getByText(savedText)).toBeInTheDocument()
})
