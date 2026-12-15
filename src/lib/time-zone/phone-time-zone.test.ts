import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPhoneTimeZone, TIME_ZONE_COOKIE } from './phone-time-zone'

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'tz' && jar.value !== undefined ? { name, value: jar.value } : undefined,
  }),
}))

beforeEach(() => {
  jar.value = undefined
})

describe('getPhoneTimeZone', () => {
  it('names the tz cookie', () => {
    expect(TIME_ZONE_COOKIE).toBe('tz')
  })

  it("returns the phone's zone from the cookie", async () => {
    jar.value = 'Asia/Singapore'
    expect(await getPhoneTimeZone()).toBe('Asia/Singapore')
  })

  it('returns null for a missing or unknown zone', async () => {
    expect(await getPhoneTimeZone()).toBeNull()
    jar.value = 'Mars/Base'
    expect(await getPhoneTimeZone()).toBeNull()
    jar.value = 'x'.repeat(200)
    expect(await getPhoneTimeZone()).toBeNull()
  })
})
