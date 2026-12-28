// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOOK,
  fallingEffect,
  hubLookChangeSchema,
  hubLookSchema,
  styleOn,
} from './hub-prefs.entity'

describe('hubLookSchema', () => {
  it('falls back part by part, so one old value never costs the rest', () => {
    expect(
      hubLookSchema.parse({ laptopStyle: 'glass', phoneStyle: 'neon', backdrop: 'forest' }),
    ).toEqual({ laptopStyle: 'glass', phoneStyle: 'classic', backdrop: 'forest', effect: 'match' })
  })

  it('is Classic on both screens with nothing saved', () => {
    expect(hubLookSchema.parse({})).toEqual(DEFAULT_LOOK)
  })
})

describe('hubLookChangeSchema', () => {
  it('takes any part alone and refuses values or names it does not know', () => {
    expect(hubLookChangeSchema.parse({ effect: 'rain' })).toEqual({ effect: 'rain' })
    expect(hubLookChangeSchema.safeParse({ phoneStyle: 'neon' }).success).toBe(false)
    expect(hubLookChangeSchema.safeParse({ user_id: 'someone' }).success).toBe(false)
  })
})

describe('styleOn', () => {
  it('keeps the two screens apart', () => {
    const look = { ...DEFAULT_LOOK, laptopStyle: 'glass' as const }
    expect(styleOn(look, 'laptop')).toBe('glass')
    expect(styleOn(look, 'phone')).toBe('classic')
  })
})

describe('fallingEffect', () => {
  it('matches the backdrop unless one was picked', () => {
    expect(fallingEffect({ ...DEFAULT_LOOK, backdrop: 'valley' })).toBe('snow')
    expect(fallingEffect({ ...DEFAULT_LOOK, backdrop: 'forest' })).toBe('fireflies')
    expect(fallingEffect({ ...DEFAULT_LOOK, backdrop: 'valley', effect: 'none' })).toBe('none')
  })
})
