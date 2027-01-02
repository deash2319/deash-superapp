import { describe, expect, it } from 'vitest'
import { aBook, id, THEM } from '../domain/nook-samples'
import { saveBook, type SaveBookInput } from './nook-save-book.use-case'
import { createNookKit, newId } from './nook-test-kit'

const TODAY = '2027-01-02'
const input = (changes: Partial<SaveBookInput> = {}): SaveBookInput => ({
  id: null,
  draft: {
    title: 'Tidewater',
    author: 'R. Lane',
    pages: 300,
    genre: null,
    format: 'kobo',
    tags: [],
  },
  today: TODAY,
  ...changes,
})
const PHOTO = {
  kind: 'photo',
  photo: { mimeType: 'image/jpeg', base64: 'AAAA' },
  colour: '#0f5a5e',
  ink: '#f7efdb',
} as const

describe('saveBook', () => {
  it('adds a book to Want to read, with a plain cover', async () => {
    const kit = createNookKit()
    const saved = await saveBook(kit)(input())
    expect(saved).toMatchObject({
      ok: true,
      value: {
        id: newId(1),
        shelf: 'want',
        page: 0,
        cover: { path: null, url: null },
        addedAt: '2027-01-02T04:00:00.000Z',
      },
    })
    expect(await kit.books.list()).toHaveLength(1)
  })

  it('keeps the cover’s picture before the book that points at it', async () => {
    const kit = createNookKit()
    const saved = await saveBook(kit)(input({ cover: PHOTO, shelf: 'reading' }))
    const path = saved.ok ? saved.value.cover.path : null
    expect(path).toMatch(/^2027\/[a-z0-9-]+\.jpg$/)
    expect(saved).toMatchObject({
      value: { startedOn: TODAY, cover: { colour: '#0f5a5e', ink: '#f7efdb' } },
    })
    expect(await kit.covers.urlsFor([path ?? ''])).toHaveProperty([path ?? ''])
  })

  it('shows a cover of Google’s without copying it, and no one else’s', async () => {
    const colours = { colour: '#0f5a5e', ink: '#f7efdb' }
    const link = {
      kind: 'link',
      url: 'https://books.google.com/books/content?id=1',
      ...colours,
    } as const
    expect(await saveBook(createNookKit())(input({ cover: link }))).toMatchObject({
      value: { cover: { path: null, url: link.url } },
    })
    const elsewhere = { ...link, url: 'https://example.com/a.jpg' }
    expect(await saveBook(createNookKit())(input({ cover: elsewhere }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('does not add the same book twice, but lets both of you have it', async () => {
    const mine = createNookKit({ books: [aBook({ title: 'TIDEWATER' })] })
    expect(await saveBook(mine)(input())).toEqual({ ok: false, error: 'already-yours' })
    const theirs = createNookKit({ books: [aBook({ ownerId: THEM })] })
    expect(await saveBook(theirs)(input())).toMatchObject({ ok: true })
  })

  it('corrects a book and keeps its place and cover', async () => {
    const cover = { path: '2026/a.jpg', url: null, colour: '#0f5a5e', ink: '#f7efdb' }
    const kit = createNookKit({ books: [aBook({ shelf: 'reading', page: 280, cover })] })
    const saved = await saveBook(kit)(
      input({ id: id(1), draft: { ...input().draft, title: 'Tidewater II', pages: 250 } }),
    )
    // The new edition is shorter than the page they were on.
    expect(saved).toMatchObject({
      value: { title: 'Tidewater II', page: 250, shelf: 'reading', cover },
    })
  })

  it('can go back to a plain cover', async () => {
    const cover = { path: '2026/a.jpg', url: null, colour: '#0f5a5e', ink: '#f7efdb' }
    const kit = createNookKit({ books: [aBook({ cover })] })
    expect(await saveBook(kit)(input({ id: id(1), cover: { kind: 'plain' } }))).toMatchObject({
      value: { cover: { path: null, colour: null } },
    })
  })

  it('refuses the other person’s book, a missing one and bad input', async () => {
    const kit = createNookKit({ books: [aBook({ ownerId: THEM })] })
    expect(await saveBook(kit)(input({ id: id(1) }))).toEqual({ ok: false, error: 'not-yours' })
    expect(await saveBook(kit)(input({ id: id(5) }))).toEqual({ ok: false, error: 'not-found' })
    expect(await saveBook(kit)(input({ today: 'today' }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
