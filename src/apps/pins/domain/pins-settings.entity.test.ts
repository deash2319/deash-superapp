import { expect, it } from 'vitest'
import { defaultSettings, settingsChangeSchema } from './pins-settings.entity'

it('starts at home with every reminder on', () => {
  expect(defaultSettings('s', 'me')).toEqual({
    id: 's',
    ownerId: 'me',
    country: 'SG',
    isAfterVisitOn: true,
    isDateNightOn: true,
    isClosedCheckOn: true,
  })
})

it('takes any part of the settings, and nothing else', () => {
  expect(settingsChangeSchema.safeParse({ country: 'KR' }).success).toBe(true)
  expect(settingsChangeSchema.safeParse({ ownerId: 'someone' }).success).toBe(false)
})
