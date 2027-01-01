import { expect, it } from 'vitest'
import { createMemoryDayMarkRepository } from './macros-day-mark.memory-repository'
import { markDay } from './macros-mark-day.use-case'

const DAY = '2026-12-28'
const build = () => {
  const marks = createMemoryDayMarkRepository()
  return { marks, mark: markDay({ marks, personId: 'p1' }) }
}

it('marks a meal skipped for the person, and takes it back', async () => {
  const { marks, mark } = build()
  expect(await mark({ day: DAY, meal: 'lunch', said: 'skipped' })).toEqual({
    ok: true,
    value: undefined,
  })
  expect(await marks.listForPerson('p1', DAY)).toEqual([
    { personId: 'p1', day: DAY, meal: 'lunch', said: 'skipped' },
  ])
  expect(await marks.listForPerson('p2', DAY)).toEqual([])
  expect(await marks.listForPerson('p1', '2026-12-29')).toEqual([])
  await mark({ day: DAY, meal: 'lunch', said: null })
  expect(await marks.listForPerson('p1', DAY)).toEqual([])
})

it('keeps one answer about a day, beside its skipped meals', async () => {
  const { marks, mark } = build()
  await mark({ day: DAY, meal: 'lunch', said: 'skipped' })
  await mark({ day: DAY, meal: null, said: 'all' })
  await mark({ day: DAY, meal: null, said: 'out' })
  const said = (await marks.listForPerson('p1', DAY)).map((one) => one.said)
  expect(said.toSorted()).toEqual(['out', 'skipped'])
})

it('refuses a mark that makes no sense', async () => {
  const { mark } = build()
  expect(await mark({ day: DAY, meal: null, said: 'skipped' })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})
