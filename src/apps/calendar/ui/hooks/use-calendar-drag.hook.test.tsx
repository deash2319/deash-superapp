import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { occurrenceDraft, shiftedBy } from '../../domain/calendar-move.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { useCalendarDrag, type Point } from './use-calendar-drag.hook'

const now = new Date(2026, 7, 10, 12)
const [dinner] = eventsOnDay(createCalendarMocks(now).events, new Date(2026, 7, 12))
if (!dinner) throw new Error('The sample calendar has no dinner')

const onPropose = vi.fn()
const onDrop = vi.fn()
const onCancel = vi.fn()
const onOpen = vi.fn()

/** Every 100 px to the right is a day; past 500 px there is nowhere to go. */
const resolve = (from: Point, at: Point) =>
  at.x > 500
    ? null
    : {
        listed: dinner,
        draft: shiftedBy(occurrenceDraft(dinner), { days: Math.round((at.x - from.x) / 100) }),
      }

const Board = () => {
  const { grab, isDragging, holder } = useCalendarDrag<Point>({
    resolve,
    onPropose,
    onDrop,
    onCancel,
  })
  return (
    <div {...holder}>
      <button
        type="button"
        onPointerDown={(event) => grab(event, { x: event.clientX, y: event.clientY })}
        onClick={onOpen}
      >
        dinner
      </button>
      {isDragging && <output>dragging</output>}
    </div>
  )
}

const pointer = { button: 0, pointerId: 1, pointerType: 'mouse', clientY: 10 }
const press = (x: number, more = {}) =>
  fireEvent.pointerDown(screen.getByRole('button'), { ...pointer, clientX: x, ...more })
const moveTo = (x: number) => fireEvent.pointerMove(window, { ...pointer, clientX: x })
const letGo = (x: number) => fireEvent.pointerUp(window, { ...pointer, clientX: x })

beforeEach(() => {
  vi.clearAllMocks()
  render(<Board />)
})

it('is a click until it has moved a few pixels', () => {
  press(100)
  moveTo(103)
  letGo(103)
  fireEvent.click(screen.getByRole('button'))
  expect(onPropose).not.toHaveBeenCalled()
  expect(onDrop).not.toHaveBeenCalled()
  expect(onOpen).toHaveBeenCalledOnce()
})

it('proposes where the pointer is, and drops there without opening the event', () => {
  press(100)
  moveTo(310)
  expect(screen.getByRole('status')).toBeInTheDocument()
  expect(onPropose.mock.lastCall?.[0]).toMatchObject({
    draft: { startsAt: new Date(2026, 7, 14, 19) },
  })
  letGo(310)
  fireEvent.click(screen.getByRole('button'), { detail: 1 })
  expect(onDrop).toHaveBeenCalledOnce()
  expect(onOpen).not.toHaveBeenCalled()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  // The next click is one of its own.
  press(310)
  letGo(310)
  fireEvent.click(screen.getByRole('button'), { detail: 1 })
  expect(onOpen).toHaveBeenCalledOnce()
})

it('proposes nothing where the event can not go, and picks it up again on the way back', () => {
  press(100)
  moveTo(600)
  expect(onPropose).toHaveBeenLastCalledWith(null)
  moveTo(200)
  expect(onPropose.mock.lastCall?.[0]).toMatchObject({ listed: dinner })
})

it('puts it back on Escape, and only then', () => {
  const outside = vi.fn()
  document.addEventListener('keydown', outside)
  press(100)
  moveTo(310)
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(onCancel).toHaveBeenCalledOnce()
  // A panel that also closes on Escape stays open.
  expect(outside).not.toHaveBeenCalled()
  letGo(310)
  expect(onDrop).not.toHaveBeenCalled()
  document.removeEventListener('keydown', outside)
})

it('leaves a finger to scroll, and other buttons alone', () => {
  press(100, { pointerType: 'touch' })
  moveTo(310)
  press(100, { button: 2 })
  moveTo(310)
  expect(onPropose).not.toHaveBeenCalled()
})
