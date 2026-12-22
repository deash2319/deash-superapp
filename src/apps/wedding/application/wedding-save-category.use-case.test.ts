import { beforeEach, describe, expect, it } from 'vitest'
import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import { NEW_GUEST_FIELDS, type Guest } from '../domain/wedding-invite.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteCategory, saveCategory, tagGuests } from './wedding-save-category.use-case'

const guest = (id: string): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: `invite-${id}`,
  name: id,
  position: 0,
})

let categories: ReturnType<typeof createMemoryRowRepository<Category>>
let guestCategories: ReturnType<typeof createMemoryRowRepository<GuestCategory>>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>
let ids: number
const newId = () => `id-${++ids}`

beforeEach(() => {
  ids = 0
  categories = createMemoryRowRepository<Category>([
    { id: 'c1', name: 'SAICO', kind: 'circle', position: 0 },
    { id: 'c2', name: 'Work', kind: 'circle', position: 3 },
  ])
  guestCategories = createMemoryRowRepository<GuestCategory>([
    { id: 'l1', guestId: 'a', categoryId: 'c1' },
  ])
  guests = createMemoryRowRepository([guest('a'), guest('b')])
})

describe('saveCategory', () => {
  const save = () => saveCategory({ categories, newId })

  it('adds a group last', async () => {
    expect(await save()({ id: null, name: ' Church friends ' })).toEqual({
      ok: true,
      value: { id: 'id-1', name: 'Church friends', kind: 'circle', position: 4 },
    })
  })

  it('saveCategory adds a role when asked', async () => {
    expect(await save()({ id: null, name: 'VIP', kind: 'role' })).toMatchObject({
      ok: true,
      value: { name: 'VIP', kind: 'role' },
    })
  })

  it('saveCategory changes only the kind when the name is the same', async () => {
    expect(await save()({ id: 'c1', name: 'SAICO', kind: 'role' })).toEqual({
      ok: true,
      value: { id: 'c1', name: 'SAICO', kind: 'role', position: 0 },
    })
    // Leaving the kind out keeps it as it is.
    expect(await save()({ id: 'c1', name: 'SAICO dancers' })).toMatchObject({
      ok: true,
      value: { name: 'SAICO dancers', kind: 'role' },
    })
  })

  it('answers the group already there for a name typed again', async () => {
    expect(await save()({ id: null, name: 'saico' })).toMatchObject({
      ok: true,
      value: { id: 'c1' },
    })
    expect(await categories.list()).toHaveLength(2)
  })

  it('renames a group, but not onto another group\u2019s name', async () => {
    expect(await save()({ id: 'c2', name: 'Work (TJC)' })).toMatchObject({
      ok: true,
      value: { id: 'c2', name: 'Work (TJC)' },
    })
    expect(await save()({ id: 'c2', name: 'Saico' })).toEqual({ ok: false, error: 'name-taken' })
    expect(await save()({ id: 'zz', name: 'New' })).toEqual({ ok: false, error: 'not-found' })
    expect(await save()({ id: null, name: '' })).toEqual({ ok: false, error: 'invalid-input' })
  })
})

describe('deleteCategory', () => {
  it('takes the group away and its links with it', async () => {
    expect(await deleteCategory({ categories, guestCategories })('c1')).toEqual({
      ok: true,
      value: undefined,
    })
    expect(await categories.findById('c1')).toBeNull()
    expect(await guestCategories.list()).toEqual([])
    expect(await deleteCategory({ categories, guestCategories })('c1')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('tagGuests', () => {
  const tag = () => tagGuests({ guests, categories, guestCategories, newId })

  it('puts people in a group, skipping anyone already in it', async () => {
    expect(await tag()({ guestIds: ['a', 'b', 'b'], categoryId: 'c1', on: true })).toEqual({
      ok: true,
      value: 1,
    })
    expect((await guestCategories.list()).map((link) => link.guestId).sort()).toEqual(['a', 'b'])
  })

  it('takes people out of a group', async () => {
    expect(await tag()({ guestIds: ['a', 'b'], categoryId: 'c1', on: false })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await guestCategories.list()).toEqual([])
  })

  it('turns down an unknown group or person', async () => {
    expect(await tag()({ guestIds: ['a'], categoryId: 'zz', on: true })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await tag()({ guestIds: ['zed'], categoryId: 'c1', on: true })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await tag()({ guestIds: [], categoryId: 'c1', on: true })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
