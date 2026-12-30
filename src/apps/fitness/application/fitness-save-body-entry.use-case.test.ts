import { describe, expect, it } from 'vitest'
import type { BodyCheck } from '../domain/fitness-body-entry.entity'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { saveBodyEntry } from './fitness-save-body-entry.use-case'

const setup = () => {
  const repos = createMemoryFitnessRepositories()
  let n = 0
  const save = saveBodyEntry({
    ...repos,
    personId: 'p1',
    newId: () => `id${++n}`,
    now: () => new Date(2026, 11, 30, 9),
  })
  return { repos, save }
}
const CHECK: BodyCheck = {
  feltOn: '2026-12-30',
  marks: [
    { part: 'quads', side: 'both', feeling: 'good_sore' },
    { part: 'shoulders', side: 'left', feeling: 'hurts' },
  ],
  injuries: [{ part: 'shoulders', side: 'left', level: 'careful' }],
}

describe('saveBodyEntry', () => {
  it('saves the day, and an injury where training should change', async () => {
    const { repos, save } = setup()
    expect((await save(CHECK)).ok).toBe(true)
    expect(await repos.bodyEntries.list()).toMatchObject([
      { personId: 'p1', feltOn: '2026-12-30', marks: CHECK.marks },
    ])
    expect(await repos.injuries.list()).toMatchObject([
      { area: 'shoulder', side: 'left', level: 'careful', startedOn: '2026-12-30', healedOn: null },
    ])
  })

  it('saves a day where everything felt normal', async () => {
    const { repos, save } = setup()
    await save({ feltOn: '2026-12-30', marks: [], injuries: [] })
    expect(await repos.bodyEntries.list()).toMatchObject([{ marks: [] }])
  })

  it('refuses a later day, a part marked twice, and a sore joint', async () => {
    const { repos, save } = setup()
    const refused = { ok: false, error: 'invalid-input' }
    expect(await save({ ...CHECK, feltOn: '2027-01-02' })).toEqual(refused)
    expect(
      await save({
        ...CHECK,
        marks: [...CHECK.marks, { part: 'quads', side: 'left', feeling: 'hurts' }],
      }),
    ).toEqual(refused)
    expect(
      await save({ ...CHECK, marks: [{ part: 'knee', side: 'left', feeling: 'good_sore' }] }),
    ).toEqual(refused)
    expect(await repos.bodyEntries.list()).toEqual([])
  })
})
