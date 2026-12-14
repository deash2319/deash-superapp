import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import type { FeedbackNote } from './feedback-note.entity'
import {
  createSupabaseFeedbackNoteRepository,
  findFeedbackHouseholdId,
} from './feedback-note.supabase-repository'
import { fromFeedbackNote } from './feedback.mappers'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'aligner',
  screen: null,
  kind: 'idea',
  body: 'Bigger ring',
  status: 'open',
  createdAt: new Date('2026-12-12T10:00:00.000Z'),
  doneAt: null,
  closeRemark: null,
  closedByName: null,
  authorName: null,
}

const row = { ...fromFeedbackNote(note, 'h1', 'u1'), created_by: 'u2' }

const setup = (answers: Record<string, FakeAnswer> = {}) => {
  const fake = createSupabaseFake(answers)
  const repository = createSupabaseFeedbackNoteRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  const feedbackQuery = () => fake.queries.find((query) => query.table === 'feedback')
  return { fake, repository, feedbackQuery }
}

describe('Supabase feedback note repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T05:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("lists the household's live notes, newest first, with who wrote each", async () => {
    const { repository, feedbackQuery } = setup({
      'core.feedback': { data: [row] },
      'core.profiles': { data: [{ id: 'u2', display_name: 'Sam' }] },
    })
    expect(await repository.list()).toEqual([{ ...note, authorName: 'Sam' }])
    const calls = feedbackQuery()?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(feedbackQuery(), 'order')).toEqual(['created_at', { ascending: false }])
  })

  it("lists one app's notes only, with who closed each", async () => {
    const closed = { ...row, status: 'done', done_at: '2026-12-13T09:00:00.000Z', done_by: 'u2' }
    const { repository, feedbackQuery } = setup({
      'core.feedback': { data: [{ ...closed, close_remark: 'Fixed' }] },
      'core.profiles': { data: [{ id: 'u2', display_name: 'Sam' }] },
    })
    expect(await repository.list({ appSlug: 'aligner' })).toMatchObject([
      { status: 'done', closeRemark: 'Fixed', closedByName: 'Sam' },
    ])
    expect(feedbackQuery()?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'aligner'] })
  })

  it('asks for every app when no app is given', async () => {
    const { repository, feedbackQuery } = setup({ 'core.feedback': { data: [] } })
    await repository.list()
    expect(feedbackQuery()?.calls.map((call) => call.args[0])).not.toContain('app_slug')
  })

  it('still lists the notes when names cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { repository } = setup({
      'core.feedback': { data: [row] },
      'core.profiles': { error: { message: 'down' } },
    })
    expect(await repository.list()).toEqual([note])
  })

  it('finds one live note by id, or null', async () => {
    expect(await setup({ 'core.feedback': { data: row } }).repository.findById('n1')).toEqual(note)
    expect(await setup({ 'core.feedback': { data: null } }).repository.findById('x')).toBeNull()
  })

  it('saves by upserting into the household', async () => {
    const { repository, feedbackQuery } = setup()
    await repository.save(note)
    expect(argsOf(feedbackQuery(), 'upsert')).toEqual([fromFeedbackNote(note, 'h1', 'u1')])
  })

  it('adds a moved note only when its id is new', async () => {
    const added = setup({ 'core.feedback': { data: [{ id: 'n1' }] } })
    expect(await added.repository.saveIfNew(note)).toBe(true)
    expect(argsOf(added.feedbackQuery(), 'upsert')).toEqual([
      fromFeedbackNote(note, 'h1', 'u1'),
      { onConflict: 'id', ignoreDuplicates: true },
    ])
    expect(await setup({ 'core.feedback': { data: [] } }).repository.saveIfNew(note)).toBe(false)
  })

  it('soft deletes: marks the row instead of removing it', async () => {
    const { repository, feedbackQuery } = setup()
    await repository.softDelete('n1')
    expect(argsOf(feedbackQuery(), 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T05:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(feedbackQuery()?.calls.map((call) => call.method)).not.toContain('delete')
  })

  it('brings a deleted note back', async () => {
    const { repository, feedbackQuery } = setup()
    await repository.restore('n1')
    expect(argsOf(feedbackQuery(), 'update')).toEqual([
      { is_deleted: false, deleted_at: null, deleted_by: null },
    ])
    expect(feedbackQuery()?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', true] })
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ 'core.feedback': { error: { message: 'down' } } })
    await expect(repository.list()).rejects.toThrow('list notes failed')
    await expect(repository.findById('n1')).rejects.toThrow('find note failed')
    await expect(repository.save(note)).rejects.toThrow('save note failed')
    await expect(repository.saveIfNew(note)).rejects.toThrow('import note failed')
    await expect(repository.softDelete('n1')).rejects.toThrow('delete note failed')
    await expect(repository.restore('n1')).rejects.toThrow('restore note failed')
  })
})

describe('findFeedbackHouseholdId', () => {
  it("finds the signed-in person's household, or null", async () => {
    const found = createSupabaseFake({ 'core.household_members': { data: { household_id: 'h1' } } })
    expect(await findFeedbackHouseholdId(found.client, 'u1')).toBe('h1')
    const none = createSupabaseFake({ 'core.household_members': { data: null } })
    expect(await findFeedbackHouseholdId(none.client, 'u1')).toBeNull()
  })

  it('throws when the database fails', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { error: { message: 'down' } } })
    await expect(findFeedbackHouseholdId(fake.client, 'u1')).rejects.toThrow('find household')
  })
})
