import { afterEach, describe, expect, it, vi } from 'vitest'
import { timeZoneBootScript } from './time-zone-browser'

afterEach(() => {
  document.cookie = 'tz=; path=/; max-age=0'
  vi.restoreAllMocks()
})

describe('timeZoneBootScript', () => {
  it("writes the phone's zone to the tz cookie", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Singapore',
    } as Intl.ResolvedDateTimeFormatOptions)
    window.eval(timeZoneBootScript())
    expect(document.cookie).toContain('tz=Asia%2FSingapore')
  })

  it('sets a cookie that lasts a year for the whole site', () => {
    expect(timeZoneBootScript()).toContain('; path=/; max-age=31536000; samesite=lax')
  })

  it('never breaks the page when the zone cannot be read', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(() => {
      throw new Error('no Intl')
    })
    expect(() => window.eval(timeZoneBootScript())).not.toThrow()
  })
})
