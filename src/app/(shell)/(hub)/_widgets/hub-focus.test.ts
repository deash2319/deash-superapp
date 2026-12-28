import { describe, expect, it } from 'vitest'
import {
  focusClock,
  focusLeft,
  focusPhase,
  IDLE_FOCUS,
  parseFocus,
  pauseFocus,
  resetFocus,
  startFocus,
  typedMinutes,
} from './hub-focus'

const NOW = 1_000_000
const MINUTE = 60_000

describe('the focus timer', () => {
  it('runs from its end time, so a sleeping tab is still right', () => {
    const running = startFocus(IDLE_FOCUS, NOW)
    expect(focusPhase(running, NOW)).toBe('running')
    expect(focusLeft(running, NOW + 10 * MINUTE)).toBe(15 * MINUTE)
    expect(focusPhase(running, NOW + 60 * MINUTE)).toBe('done')
    expect(focusLeft(running, NOW + 60 * MINUTE)).toBe(0)
  })

  it('keeps what is left while paused, however long', () => {
    const paused = pauseFocus(startFocus(IDLE_FOCUS, NOW), NOW + 5 * MINUTE)
    expect(focusPhase(paused, NOW + 90 * MINUTE)).toBe('paused')
    const again = startFocus(paused, NOW + 90 * MINUTE)
    expect(focusLeft(again, NOW + 90 * MINUTE)).toBe(20 * MINUTE)
  })

  it('starts from the top once done, and after a reset', () => {
    const running = startFocus({ ...IDLE_FOCUS, minutes: 10 }, NOW)
    const again = startFocus(running, NOW + 11 * MINUTE)
    expect(focusLeft(again, NOW + 11 * MINUTE)).toBe(10 * MINUTE)
    expect(resetFocus(running)).toEqual({ minutes: 10, endsAt: null, leftMs: null })
  })
})

describe('parseFocus', () => {
  it('starts fresh from anything it does not know', () => {
    for (const odd of [null, '', '{oops', '{"minutes":900}', '7']) {
      expect(parseFocus(odd)).toEqual(IDLE_FOCUS)
    }
  })
})

describe('typedMinutes', () => {
  it('stays between 1 and 180, and waits while the box is empty', () => {
    expect(typedMinutes('45')).toBe(45)
    expect(typedMinutes('0')).toBe(1)
    expect(typedMinutes('999')).toBe(180)
    expect(typedMinutes('')).toBeNull()
  })
})

describe('focusClock', () => {
  it('reads zero only at the end', () => {
    expect(focusClock(25 * MINUTE)).toBe('25:00')
    expect(focusClock(59_001)).toBe('1:00')
    expect(focusClock(1)).toBe('0:01')
    expect(focusClock(0)).toBe('0:00')
  })
})
