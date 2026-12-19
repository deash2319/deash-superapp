// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { importGuests, readSheet, type ImportDb } from './wedding-guests'

const FIXTURE = readFileSync('scripts/import/fixtures/wedding-guests.csv', 'utf8')

/** The wedding tables in memory, with two templates already made. */
const memoryDb = () => {
  const tables = new Map<string, Record<string, unknown>[]>()
  let ids = 0
  const rowsOf = (table: string) => tables.get(table) ?? []
  const db: ImportDb = {
    existingRefs: async (table) => new Set(rowsOf(table).map((row) => String(row.source_ref))),
    idsByRef: async (table) =>
      new Map(rowsOf(table).map((row) => [String(row.source_ref), String(row.id)])),
    templateIds: async () =>
      new Map([
        ['formal', 'tpl-formal'],
        ['casual', 'tpl-casual'],
      ]),
    insert: async (table, rows) => {
      tables.set(table, [
        ...rowsOf(table),
        ...rows.map((row) => ({ ...row, id: `${table}-${++ids}` })),
      ])
    },
  }
  return { db, rowsOf }
}

describe('reading the sheet', () => {
  it('reads each person, with quoted lists of categories', () => {
    const { rows, problems } = readSheet(FIXTURE)
    expect(problems).toEqual([])
    expect(rows[2]).toMatchObject({
      code: 'JJ2027',
      side: 'deon',
      categories: ['SAICO', 'Commotion', 'The Movement'],
      role: 'Best man',
      church: true,
      dinner: true,
    })
    expect(rows[1]).toMatchObject({ phone: null, church: true, dinner: false })
  })

  it('rejects a duplicate code, an empty side, a code outside CODE_PATTERN, and church=no with dinner=no, listing row numbers', () => {
    const sheet = [
      'group,code,name,phone,side,categories,role,church,dinner,template',
      'A,Tan1234,One,,ash,,,yes,yes,',
      'A,tan1234,Two,,ash,,,yes,yes,',
      'B,Lee0001,Three,,,,,yes,yes,',
      'C,no spaces,Four,,both,,,yes,yes,',
      'D,Ong0001,Five,,both,,,no,no,',
    ].join('\n')
    expect(readSheet(sheet).problems).toEqual([
      'Row 3: code tan1234 is also on row 2',
      'Row 4: side should be deon, ash or both',
      'Row 5: code "no spaces" should be 4 to 40 letters, digits or dashes',
      'Row 6: invited to neither church nor dinner',
    ])
  })

  it('names missing columns', () => {
    expect(readSheet('group,code,name\nA,Tan1234,One').problems).toEqual([
      'Missing columns: phone, side, categories, role, church, dinner, template',
    ])
  })
})

describe('importing', () => {
  it('rows with the same group become one invite; unknown categories and roles are created once', async () => {
    const { db, rowsOf } = memoryDb()
    const { rows } = readSheet(FIXTURE)
    const result = await importGuests(db, 'h1', rows, true)
    expect(result.counts).toEqual({ groups: 2, guests: 3, categories: 6, links: 7 })
    expect(rowsOf('invites').map((row) => row.name)).toEqual(['Tan family', 'Jia Jian'])
    expect(rowsOf('categories').find((row) => row.name === 'Best man')).toMatchObject({
      kind: 'role',
    })
    const mei = rowsOf('guests').find((row) => row.code === 'Tan5678')
    expect(mei).toMatchObject({
      invite_id: 'invites-1',
      position: 1,
      side: 'ash',
      attends_dinner: false,
      template_id: 'tpl-formal',
      source: 'import',
      source_ref: 'tan5678',
    })
  })

  it('dry run prints counts and writes nothing', async () => {
    const { db, rowsOf } = memoryDb()
    const result = await importGuests(db, 'h1', readSheet(FIXTURE).rows, false)
    expect(result.counts.guests).toBe(3)
    expect(rowsOf('guests')).toEqual([])
  })

  it('second run changes nothing', async () => {
    const { db, rowsOf } = memoryDb()
    const { rows } = readSheet(FIXTURE)
    await importGuests(db, 'h1', rows, true)
    const again = await importGuests(db, 'h1', rows, true)
    expect(again.counts).toEqual({ groups: 0, guests: 0, categories: 0, links: 0 })
    expect(rowsOf('guests')).toHaveLength(3)
  })

  it('stops on a template that does not exist', async () => {
    const { db } = memoryDb()
    const rows = readSheet(FIXTURE).rows.map((row) => ({ ...row, template: 'Fancy' }))
    expect((await importGuests(db, 'h1', rows, true)).problems[0]).toBe(
      'Row 2: no template called "Fancy"',
    )
  })
})
