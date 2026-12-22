import { beforeEach, expect, it } from 'vitest'
import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import { addGuests } from './wedding-add-guests.use-case'
import { createMemoryRowRepository } from './wedding-row.memory-repository'

let invites: ReturnType<typeof createMemoryRowRepository<Invite>>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>
let categories: ReturnType<typeof createMemoryRowRepository<Category>>
let guestCategories: ReturnType<typeof createMemoryRowRepository<GuestCategory>>
let ids: number
const newId = () => `id-${++ids}`
const add = () => addGuests({ invites, guests, categories, guestCategories, newId })

beforeEach(() => {
  ids = 0
  invites = createMemoryRowRepository<Invite>()
  guests = createMemoryRowRepository<Guest>()
  categories = createMemoryRowRepository<Category>([
    { id: 'c1', name: 'SAICO', kind: 'circle', position: 0 },
  ])
  guestCategories = createMemoryRowRepository<GuestCategory>()
})

it('adds each name as a person of their own, at the church, with the plan, side and group', async () => {
  const result = await add()({
    names: ['Zoey', 'Za'],
    side: 'ash',
    categoryId: 'c1',
    plan: 'maybe',
  })
  expect(result.ok && result.value.map((guest) => guest.name)).toEqual(['Zoey', 'Za'])
  expect(await invites.list()).toEqual([
    { id: 'id-1', name: 'Zoey', notes: null },
    { id: 'id-3', name: 'Za', notes: null },
  ])
  expect(await guests.findById('id-2')).toMatchObject({
    inviteId: 'id-1',
    side: 'ash',
    attendsChurch: true,
    attendsDinner: false,
    dinnerUndecided: true,
    churchRsvp: 'waiting',
    dinnerRsvp: 'waiting',
    replyBy: null,
    code: null,
    templateId: null,
  })
  expect((await guestCategories.list()).map((link) => link.guestId)).toEqual(['id-2', 'id-4'])
})

it('adds people in no group', async () => {
  await add()({ names: ['Ray'], side: 'deon', categoryId: null, plan: 'in' })
  expect(await guests.list()).toMatchObject([{ name: 'Ray', attendsDinner: true }])
  expect(await guestCategories.list()).toEqual([])
})

it('turns down no names, a blank name and an unknown group', async () => {
  const input = { side: 'deon' as const, categoryId: null, plan: 'in' as const }
  expect(await add()({ ...input, names: [] })).toEqual({ ok: false, error: 'invalid-input' })
  expect(await add()({ ...input, names: [' '] })).toEqual({ ok: false, error: 'invalid-input' })
  expect(await add()({ ...input, names: ['Ray'], categoryId: 'zz' })).toEqual({
    ok: false,
    error: 'not-found',
  })
  expect(await guests.list()).toEqual([])
})
