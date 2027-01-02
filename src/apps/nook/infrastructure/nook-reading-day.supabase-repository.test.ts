import { expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import { createSupabaseReadingDayRepository } from './nook-reading-day.supabase-repository'

const build = (answer: FakeAnswer) => {
  const fake = createSupabaseFake({ 'nook.reading_days': answer })
  const context = { client: fake.client, householdId: 'h1', userId: 'u1' }
  return { days: createSupabaseReadingDayRepository(context), queries: fake.queries }
}

it('lists both people’s days', async () => {
  const { days } = build({ data: [{ owner_id: 'u2', read_on: '2027-01-02' }] })
  expect(await days.list()).toEqual([{ ownerId: 'u2', readOn: '2027-01-02' }])
})

it('marks a day in your name, and is happy when it was marked already', async () => {
  const { days, queries } = build({})
  await days.mark('2027-01-02')
  expect(argsOf(queries[0], 'insert')).toEqual([
    { household_id: 'h1', owner_id: 'u1', read_on: '2027-01-02' },
  ])
  const again = { message: 'duplicate', code: '23505' }
  await expect(build({ error: again }).days.mark('2027-01-02')).resolves.toBeUndefined()
  const refused = { message: 'denied', code: '42501' }
  await expect(build({ error: refused }).days.mark('2027-01-02')).rejects.toThrow('denied')
})
