import { describe, expect, it } from 'vitest'
import { PAGE_SIZE, readAll, saveRow, softDeleted, unwrap } from './money-rows.supabase-repository'
import { fakeDb, ME, NOW } from './money-test-rows.fixture'

describe('unwrap', () => {
  it('hands back the data when there is no error', () => {
    expect(unwrap({ data: [1], error: null }, 'read')).toEqual([1])
  })

  it('throws, naming the step, when the database answers with an error', () => {
    expect(() => unwrap({ data: null, error: { message: 'nope', code: '42501' } }, 'read')).toThrow(
      'money: read failed (42501 nope)',
    )
  })
})

describe('readAll', () => {
  it('keeps asking for pages until one comes back short', async () => {
    const asked: [number, number][] = []
    const total = PAGE_SIZE * 2 + 5
    const rows = await readAll('read', async (from, to) => {
      asked.push([from, to])
      return {
        data: Array.from({ length: Math.max(0, Math.min(to, total - 1) - from + 1) }),
        error: null,
      }
    })
    expect(rows).toHaveLength(total)
    expect(asked).toEqual([
      [0, PAGE_SIZE - 1],
      [PAGE_SIZE, PAGE_SIZE * 2 - 1],
      [PAGE_SIZE * 2, PAGE_SIZE * 3 - 1],
    ])
  })

  it('throws when a page fails', async () => {
    await expect(
      readAll('read', async () => ({ data: null, error: { message: 'down' } })),
    ).rejects.toThrow('money: read failed')
  })
})

describe('softDeleted', () => {
  it('marks a row deleted by the signed-in person, now', () => {
    const { db } = fakeDb()
    expect(softDeleted(db)).toEqual({
      is_deleted: true,
      deleted_at: NOW.toISOString(),
      deleted_by: ME,
    })
  })
})

describe('saveRow', () => {
  it('adds the full row when nothing has that id yet', async () => {
    const { db, rows } = fakeDb()
    await saveRow(db, 'pots', 'p1', { name: 'Trip' }, { id: 'p1', name: 'Trip', created_by: ME })
    expect(rows('money.pots')).toEqual([
      { id: 'p1', name: 'Trip', created_by: ME, is_deleted: false },
    ])
  })

  it('changes only the editable columns of a row that is already there', async () => {
    const { db, rows } = fakeDb({
      'money.pots': [{ id: 'p1', name: 'Trip', created_by: 'user-partner' }],
    })
    await saveRow(db, 'pots', 'p1', { name: 'Japan' }, { id: 'p1', name: 'Japan', created_by: ME })
    expect(rows('money.pots')).toEqual([{ id: 'p1', name: 'Japan', created_by: 'user-partner' }])
  })

  it('throws when the update fails', async () => {
    const { db, failNext } = fakeDb()
    failNext('update', 'money.pots')
    await expect(saveRow(db, 'pots', 'p1', {}, { id: 'p1' })).rejects.toThrow('update pots')
  })
})
