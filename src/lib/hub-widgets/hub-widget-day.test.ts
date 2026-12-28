import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getWidgetDay } from './hub-widget-day'

const phone = vi.hoisted(() => ({ zone: null as string | null }))
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('@/lib/time-zone/phone-time-zone', () => ({ getPhoneTimeZone: async () => phone.zone }))

// 5pm UTC on the 28th is already the 29th in Singapore.
beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-28T17:00:00Z') }))
afterEach(() => vi.useRealTimers())

it('is the day where the person is', async () => {
  phone.zone = 'Europe/London'
  expect(await getWidgetDay()).toMatchObject({ timeZone: 'Europe/London', today: '2026-12-28' })
})

it('is home’s day until the browser has said where it is', async () => {
  phone.zone = null
  expect(await getWidgetDay()).toMatchObject({ timeZone: 'Asia/Singapore', today: '2026-12-29' })
})
