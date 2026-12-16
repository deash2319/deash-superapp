import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosPhotoDate } from './macros-photo-date.component'

it('offers the day the photo was taken, or keeping the day the sheet was opened for', () => {
  const onUse = vi.fn()
  const onKeep = vi.fn()
  render(
    <MacrosPhotoDate
      takenAt={new Date(2026, 11, 14, 19, 42)}
      takenOn="2026-12-14"
      dateKey="2026-12-16"
      today="2026-12-16"
      onUse={onUse}
      onKeep={onKeep}
    />,
  )
  expect(screen.getByText(/Taken on Mon, 14 Dec at 7:42/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Log on Mon, 14 Dec' }))
  expect(onUse).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Keep Today' }))
  expect(onKeep).toHaveBeenCalledOnce()
})

it('says yesterday in words', () => {
  render(
    <MacrosPhotoDate
      takenAt={new Date(2026, 11, 15, 8, 5)}
      takenOn="2026-12-15"
      dateKey="2026-12-16"
      today="2026-12-16"
      onUse={() => {}}
      onKeep={() => {}}
    />,
  )
  expect(screen.getByText(/Taken yesterday at 8:05/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Log on Yesterday' })).toBeInTheDocument()
})
