import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fetchCoverPicture,
  findCatalogueCovers,
  isCoverAddress,
  searchCatalogues,
} from '@/integrations/books/books'
import { getViewer } from '@/lib/auth/viewer'
import {
  copyBookAction,
  findCoversAction,
  finishBookAction,
  getNookOverviewAction,
  loadCoverAction,
  moveBookAction,
  removeAction,
  restoreAction,
  saveBookAction,
  saveGoalAction,
  saveListAction,
  saveNoteAction,
  searchBooksAction,
  setBookListsAction,
  setProgressAction,
} from './nook.actions'
import {
  createMockNookContainer,
  createSupabaseNookContainer,
  MOCK_OTHER_ID,
} from './nook.container'

vi.mock('@/integrations/books/books', () => ({
  searchCatalogues: vi.fn(),
  findCatalogueCovers: vi.fn(),
  fetchCoverPicture: vi.fn(),
  isCoverAddress: vi.fn(),
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./nook.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./nook.container')>()),
  createSupabaseNookContainer: vi.fn(),
}))

const today = '2027-01-20'
const draft = {
  title: 'New',
  author: null,
  pages: 100,
  genre: null,
  format: 'paper',
  tags: [],
} as const
const SIGNED_OUT = { ok: false, error: 'signed-out' }
const COVER = 'https://covers.openlibrary.org/b/id/1-L.jpg'

const signOut = () => vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: {}, userId: 'u1', householdId: 'h1' },
  } as never)
  vi.mocked(createSupabaseNookContainer).mockReturnValue(
    createMockNookContainer('sample', new Date('2027-01-20T04:00:00Z')),
  )
  vi.mocked(isCoverAddress).mockReturnValue(true)
})

describe('library actions', () => {
  it('runs each change for the signed-in person', async () => {
    const added = await saveBookAction({ id: null, draft: { ...draft, tags: [] }, today })
    if (!added.ok) throw new Error(added.error)
    const bookId = added.value.id
    const ok = { ok: true }
    expect(await setProgressAction({ bookId, page: 5, chapter: 0, today })).toMatchObject(ok)
    expect(await moveBookAction({ bookId, shelf: 'stopped', today })).toMatchObject(ok)
    expect(
      await finishBookAction({
        bookId,
        finishedOn: today,
        halfStars: null,
        line: null,
        isHidden: false,
      }),
    ).toMatchObject(ok)
    expect(
      await saveNoteAction({
        id: null,
        bookId,
        draft: {
          about: 'book',
          chapter: null,
          page: null,
          quote: null,
          body: 'Hi',
          isHidden: false,
        },
      }),
    ).toMatchObject(ok)
    expect(await saveListAction({ id: null, draft: { name: 'L', colour: 'sea' } })).toMatchObject(
      ok,
    )
    expect(await setBookListsAction({ bookId, listIds: [] })).toMatchObject(ok)
    expect(await saveGoalAction({ year: 2027, books: 9 })).toMatchObject(ok)
    expect(await removeAction('books', bookId)).toMatchObject(ok)
    expect(await restoreAction('books', bookId)).toMatchObject(ok)
  })

  it('copies one of the other person’s books', async () => {
    const overview = await getNookOverviewAction()
    const theirs = overview.ok
      ? overview.value.books.find(
          ({ ownerId, title }) => ownerId === MOCK_OTHER_ID && title === 'Small Hours',
        )
      : undefined
    expect(await copyBookAction(theirs?.id ?? '')).toMatchObject({
      ok: true,
      value: { shelf: 'want' },
    })
  })

  it('checks ids and kinds before asking the database', async () => {
    const invalid = { ok: false, error: 'invalid-input' }
    expect(await copyBookAction('x')).toEqual(invalid)
    expect(await removeAction('books', 'x')).toEqual(invalid)
    expect(await restoreAction('goals' as never, crypto.randomUUID())).toEqual(invalid)
    expect(createSupabaseNookContainer).not.toHaveBeenCalled()
  })

  it('does nothing for someone signed out', async () => {
    signOut()
    expect(await getNookOverviewAction()).toEqual(SIGNED_OUT)
    expect(await saveGoalAction({ year: 2027, books: 9 })).toEqual(SIGNED_OUT)
  })
})

describe('looking books up', () => {
  const found = {
    key: '/works/OL1W',
    title: 'Tidewater',
    author: null,
    pages: null,
    year: null,
    thumbnail: null,
  }

  it('searches, with the catalogue’s subjects tidied to a genre', async () => {
    vi.mocked(searchCatalogues).mockResolvedValue({
      ok: true,
      value: [{ ...found, subjects: ['Fiction, romance, general'] }],
    })
    expect(await searchBooksAction('tide')).toEqual({
      ok: true,
      value: [{ ...found, genre: 'Romance' }],
    })
  })

  it('says when a search or covers could not be had', async () => {
    vi.mocked(searchCatalogues).mockResolvedValue({ ok: false, error: 'failed' })
    vi.mocked(findCatalogueCovers).mockResolvedValue({ ok: false, error: 'failed' })
    expect(await searchBooksAction('tide')).toEqual({ ok: false, error: 'lookup-failed' })
    expect(await findCoversAction({ title: 'T', author: null, key: null })).toEqual({
      ok: false,
      error: 'lookup-failed',
    })
  })

  it('fetches a cover only from the catalogues', async () => {
    const picture = { mimeType: 'image/jpeg', base64: 'AAAA' }
    vi.mocked(fetchCoverPicture).mockResolvedValue(picture)
    expect(await loadCoverAction(COVER)).toEqual({ ok: true, value: picture })
    vi.mocked(fetchCoverPicture).mockRejectedValue(new Error('down'))
    expect(await loadCoverAction(COVER)).toEqual({ ok: false, error: 'lookup-failed' })
    vi.mocked(isCoverAddress).mockReturnValue(false)
    expect(await loadCoverAction('https://example.com/a')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('is closed to anyone signed out', async () => {
    signOut()
    expect(await searchBooksAction('tide')).toEqual(SIGNED_OUT)
    expect(await findCoversAction({ title: 'T', author: null, key: null })).toEqual(SIGNED_OUT)
    expect(await loadCoverAction(COVER)).toEqual(SIGNED_OUT)
    expect(searchCatalogues).not.toHaveBeenCalled()
    expect(fetchCoverPicture).not.toHaveBeenCalled()
  })
})
