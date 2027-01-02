import { expect, it } from 'vitest'
import { readLink } from './pins-link.entity'

it('knows the same reel however it was shared', () => {
  const ids = [
    'https://www.instagram.com/reel/Dhc_Sx_hHIA/?igsh=abc',
    'https://www.instagram.com/reels/Dhc_Sx_hHIA/',
    'https://instagram.com/p/Dhc_Sx_hHIA',
    'https://www.instagram.com/someone/reel/Dhc_Sx_hHIA/',
  ].map((address) => readLink(address)?.externalId)
  expect(new Set(ids)).toEqual(new Set(['Dhc_Sx_hHIA']))
})

it('drops what the share button added', () => {
  expect(readLink('https://www.instagram.com/reel/abc/?igsh=me')?.url).toBe(
    'https://www.instagram.com/reel/abc/',
  )
})

it('reads TikTok and YouTube', () => {
  expect(readLink('https://www.tiktok.com/@a.b/video/7300000000000000001?_r=1')).toMatchObject({
    platform: 'tiktok',
    externalId: '7300000000000000001',
  })
  expect(readLink('https://vt.tiktok.com/ZS123/')).toMatchObject({
    platform: 'tiktok',
    externalId: 'https://vt.tiktok.com/ZS123/',
  })
  expect(readLink('https://youtu.be/abc-1')?.externalId).toBe('abc-1')
  expect(readLink('https://www.youtube.com/watch?v=abc-1&t=3')?.externalId).toBe('abc-1')
  expect(readLink('https://www.youtube.com/shorts/abc-1')?.externalId).toBe('abc-1')
})

it('takes any other https address as it is, and nothing else', () => {
  expect(readLink('https://example.com/a?b=1')).toEqual({
    url: 'https://example.com/a?b=1',
    platform: 'other',
    externalId: 'https://example.com/a?b=1',
  })
  expect(readLink('http://example.com')).toBeNull()
  expect(readLink('javascript:alert(1)')).toBeNull()
  expect(readLink('aubette')).toBeNull()
})
