import { expect, it } from 'vitest'
import type { Injury } from '../domain/fitness-injury.entity'
import { createMemoryBodyEntries } from './fitness-body-entry.memory-repository'
import { createMemoryRows } from './fitness-rows.memory-repository'

const entry = { id: 'e1', personId: 'p1', feltOn: '2026-12-30', marks: [] }
const knee: Injury = {
  id: 'i1',
  personId: 'p1',
  area: 'knee',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-12-30',
  healedOn: null,
}

it('keeps one entry a day, and does not add an injury that is already open', async () => {
  const injuries = createMemoryRows<Injury>()
  const entries = createMemoryBodyEntries([entry], injuries)
  await entries.save(
    { ...entry, id: 'e2', marks: [{ part: 'knee', side: 'left', feeling: 'hurts' }] },
    [knee],
  )
  await entries.save({ ...entry, id: 'e3' }, [{ ...knee, id: 'i2' }])
  expect(await entries.list()).toEqual([entry])
  expect(await injuries.list()).toEqual([knee])
})
