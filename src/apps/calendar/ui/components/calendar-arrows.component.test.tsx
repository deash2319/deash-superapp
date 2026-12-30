import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CalendarArrows } from './calendar-arrows.component'

it('moves one back or one on, by its unit', () => {
  const onMove = vi.fn()
  render(<CalendarArrows unit="week" onMove={onMove} />)
  fireEvent.click(screen.getByRole('button', { name: 'Previous week' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next week' }))
  expect(onMove.mock.calls).toEqual([[-1], [1]])
})
