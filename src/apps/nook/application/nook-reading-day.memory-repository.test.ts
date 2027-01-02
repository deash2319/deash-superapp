import { expect, it } from 'vitest'
import { createMemoryReadingDayRepository } from './nook-reading-day.memory-repository'

it('counts a day once for the person, whoever else read', async () => {
  const days = createMemoryReadingDayRepository('me', [{ ownerId: 'them', readOn: '2027-01-02' }])
  await days.mark('2027-01-02')
  await days.mark('2027-01-02')
  expect(await days.list()).toEqual([
    { ownerId: 'them', readOn: '2027-01-02' },
    { ownerId: 'me', readOn: '2027-01-02' },
  ])
})
