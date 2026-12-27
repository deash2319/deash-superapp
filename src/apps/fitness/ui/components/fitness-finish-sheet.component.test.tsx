import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FinishSheet, type FinishTarget } from './fitness-finish-sheet.component'

const target: FinishTarget = {
  startedAt: new Date(2026, 11, 14, 18, 0, 30),
  likelyEnd: new Date(2026, 11, 14, 18, 50),
  now: new Date(2026, 11, 15, 10, 5),
}

const renderSheet = (isSaving = false) => {
  const onFinish = vi.fn()
  const onClose = vi.fn()
  render(<FinishSheet target={target} isSaving={isSaving} onFinish={onFinish} onClose={onClose} />)
  return { onFinish, onClose }
}

const pick = (day: string, time: string) => {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: day } })
  fireEvent.change(screen.getByLabelText('Time'), { target: { value: time } })
  fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
}

describe('FinishSheet', () => {
  it('starts at the likely end and saves it', () => {
    const { onFinish } = renderSheet()
    expect(screen.getByText('It has been open for 16 hours.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save this time' }))
    expect(onFinish).toHaveBeenCalledWith(target.likelyEnd)
  })

  it('refuses a time before the start, still to come or left empty', () => {
    const { onFinish } = renderSheet()
    pick('2026-12-14', '17:30')
    expect(screen.getByRole('alert')).toHaveTextContent('That is before the workout started.')
    pick('2026-12-15', '11:00')
    expect(screen.getByRole('alert')).toHaveTextContent('That time is still to come.')
    pick('2026-12-15', '')
    expect(screen.getByRole('alert')).toHaveTextContent('Fill in the date and time.')
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('takes the minute it started in as the start', () => {
    const { onFinish } = renderSheet()
    pick('2026-12-14', '18:00')
    expect(onFinish).toHaveBeenCalledWith(target.startedAt)
  })

  it('can end it just now, or be closed with the workout left open', () => {
    const { onFinish, onClose } = renderSheet()
    fireEvent.click(screen.getByRole('button', { name: 'It ended just now' }))
    expect(onFinish).toHaveBeenCalledWith(target.now)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('is off while saving', () => {
    renderSheet(true)
    expect(screen.getByRole('button', { name: 'Save this time' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'It ended just now' })).toBeDisabled()
  })
})
