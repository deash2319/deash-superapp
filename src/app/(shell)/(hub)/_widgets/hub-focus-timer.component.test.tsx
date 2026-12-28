import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FOCUS_KEY } from './hub-focus'
import { HubFocusTimer } from './hub-focus-timer.component'

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const clock = () => screen.getByRole('timer').textContent
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T15:00:00') })
  localStorage.setItem(FOCUS_KEY, JSON.stringify({ minutes: 25, endsAt: null, leftMs: null }))
})
afterEach(() => vi.useRealTimers())

describe('HubFocusTimer', () => {
  it('counts down, pauses, carries on and resets', () => {
    render(<HubFocusTimer />)
    expect(clock()).toBe('25:00')
    press('Start')
    wait(61_000)
    expect(clock()).toBe('23:59')
    press('Pause')
    wait(60_000)
    expect(clock()).toBe('23:59')
    expect(screen.getByRole('status')).toHaveTextContent('Paused')
    press('Carry on')
    wait(1_000)
    expect(clock()).toBe('23:58')
    press('Reset the timer')
    expect(clock()).toBe('25:00')
  })

  it('says when time is up, and can go again', () => {
    render(<HubFocusTimer />)
    press('Start')
    wait(25 * 60_000 + 500)
    expect(clock()).toBe('0:00')
    expect(screen.getByRole('status')).toHaveTextContent("Time's up")
    press('Start again')
    expect(clock()).toBe('25:00')
  })

  it('remembers the minutes typed, and lets the box be empty for a moment', () => {
    const { unmount } = render(<HubFocusTimer />)
    const box = screen.getByRole('textbox', { name: /^min/ })
    fireEvent.change(box, { target: { value: '' } })
    expect(box).toHaveValue('')
    fireEvent.change(box, { target: { value: '45' } })
    expect(clock()).toBe('45:00')
    unmount()
    render(<HubFocusTimer />)
    expect(clock()).toBe('45:00')
  })

  it('carries on after the page was closed', () => {
    const { unmount } = render(<HubFocusTimer />)
    press('Start')
    unmount()
    vi.setSystemTime(new Date('2026-12-28T15:10:00'))
    render(<HubFocusTimer />)
    wait(250)
    expect(clock()).toBe('15:00')
  })
})
