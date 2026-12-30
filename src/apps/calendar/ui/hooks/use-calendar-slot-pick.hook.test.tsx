import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useCalendarSlotPick } from './use-calendar-slot-pick.hook'

const day = new Date(2026, 7, 13)
const at = (hour: number, minutes = 0) => new Date(2026, 7, 13, hour, minutes)
const onPick = vi.fn()

/** A day of 40 px an hour, so 10am is 400 px down. */
const Column = () => {
  const { picking, handlers } = useCalendarSlotPick({ hourPx: 40, onPick })
  return (
    <div data-testid="column" {...handlers(day)}>
      <button type="button">an event</button>
      {picking && (
        <output>{`${picking.startsAt.getHours()} to ${picking.endsAt.getHours()}`}</output>
      )}
    </div>
  )
}

const pointer = { button: 0, pointerId: 1, pointerType: 'mouse' }

beforeEach(() => {
  onPick.mockClear()
  render(<Column />)
})

it('takes the half hour that was clicked, for an hour', () => {
  const column = screen.getByTestId('column')
  fireEvent.pointerDown(column, { ...pointer, clientY: 430 })
  // A hand that shakes is still a click.
  fireEvent.pointerMove(column, { ...pointer, clientY: 433 })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  fireEvent.pointerUp(column, { ...pointer, clientY: 433 })
  expect(onPick).toHaveBeenCalledExactlyOnceWith({ startsAt: at(10, 30), endsAt: at(11, 30) })
})

it('takes a longer stretch when it is dragged over, and shows it on the way', () => {
  const column = screen.getByTestId('column')
  fireEvent.pointerDown(column, { ...pointer, clientY: 400 })
  fireEvent.pointerMove(column, { ...pointer, clientY: 510 })
  expect(screen.getByRole('status')).toHaveTextContent('10 to 13')
  fireEvent.pointerUp(column, { ...pointer, clientY: 510 })
  expect(onPick).toHaveBeenCalledExactlyOnceWith({ startsAt: at(10), endsAt: at(13) })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('stays inside the day', () => {
  const column = screen.getByTestId('column')
  fireEvent.pointerDown(column, { ...pointer, clientY: 900 })
  fireEvent.pointerMove(column, { ...pointer, clientY: 2000 })
  fireEvent.pointerUp(column, { ...pointer, clientY: 2000 })
  expect(onPick).toHaveBeenCalledWith({ startsAt: at(22, 30), endsAt: new Date(2026, 7, 14) })
})

it('drops a drag on Escape, or when the browser takes the pointer away', () => {
  const column = screen.getByTestId('column')
  fireEvent.pointerDown(column, { ...pointer, clientY: 400 })
  fireEvent.pointerMove(column, { ...pointer, clientY: 510 })
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  fireEvent.pointerUp(column, { ...pointer, clientY: 510 })
  fireEvent.pointerDown(column, { ...pointer, clientY: 400 })
  fireEvent.pointerCancel(column, pointer)
  fireEvent.pointerUp(column, { ...pointer, clientY: 400 })
  expect(onPick).not.toHaveBeenCalled()
})

it('leaves events, other buttons and a finger that scrolls alone', () => {
  const column = screen.getByTestId('column')
  const event = screen.getByRole('button', { name: 'an event' })
  fireEvent.pointerDown(event, { ...pointer, clientY: 400 })
  fireEvent.pointerUp(event, { ...pointer, clientY: 400 })
  fireEvent.pointerDown(column, { ...pointer, button: 2, clientY: 400 })
  fireEvent.pointerUp(column, { ...pointer, button: 2, clientY: 400 })
  const finger = { ...pointer, pointerType: 'touch' }
  fireEvent.pointerDown(column, { ...finger, clientY: 400 })
  fireEvent.pointerMove(column, { ...finger, clientY: 480 })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  fireEvent.pointerUp(column, { ...finger, clientY: 480 })
  expect(onPick).not.toHaveBeenCalled()
  // A tap is a click.
  fireEvent.pointerDown(column, { ...finger, clientY: 400 })
  fireEvent.pointerUp(column, { ...finger, clientY: 400 })
  expect(onPick).toHaveBeenCalledOnce()
})
