import { beforeEach, describe, expect, it } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from '../domain/wedding-invite.entity'
import type { Table } from '../domain/wedding-table.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteTable, saveTable } from './wedding-save-table.use-case'

const seated = (id: string, minute: number): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: 'i1',
  name: id,
  position: 0,
  tableId: 't1',
  seatedAt: new Date(2030, 0, 1, 12, minute),
})

let tables: ReturnType<typeof createMemoryRowRepository<Table>>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>
const newId = () => 'new'

beforeEach(() => {
  tables = createMemoryRowRepository<Table>([{ id: 't1', name: 'Family', seats: 3, position: 0 }])
  guests = createMemoryRowRepository([seated('first', 1), seated('second', 2), seated('third', 3)])
})

describe('saveTable', () => {
  it('adds a table at the end', async () => {
    expect(
      await saveTable({ tables, guests, newId })({
        id: null,
        draft: { name: 'Friends', seats: 8 },
      }),
    ).toEqual({ ok: true, value: { id: 'new', name: 'Friends', seats: 8, position: 1 } })
  })

  it('unseats the latest seated when the seats go down', async () => {
    await saveTable({ tables, guests, newId })({ id: 't1', draft: { name: 'Family', seats: 1 } })
    const atTable = (await guests.list()).filter((guest) => guest.tableId === 't1')
    expect(atTable.map((guest) => guest.id)).toEqual(['first'])
    expect(await guests.findById('third')).toMatchObject({ tableId: null, seatedAt: null })
    expect(await tables.findById('t1')).toMatchObject({ seats: 1, position: 0 })
  })

  it('refuses bad input and an unknown table', async () => {
    const save = saveTable({ tables, guests, newId })
    expect(await save({ id: null, draft: { name: '', seats: 6 } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await save({ id: 'gone', draft: { name: 'X', seats: 6 } })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('deleteTable', () => {
  it('removes the table and unseats everyone at it', async () => {
    expect(await deleteTable({ tables, guests })('t1')).toEqual({ ok: true, value: undefined })
    expect(await tables.list()).toEqual([])
    expect((await guests.list()).every((guest) => guest.tableId === null)).toBe(true)
    expect(await deleteTable({ tables, guests })('t1')).toEqual({ ok: false, error: 'not-found' })
  })
})
