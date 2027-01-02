import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PLAIN_CHOICE } from '../hooks/use-nook-cover-reader.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookAddScreen } from './nook-add.screen'

const reader = vi.hoisted(() => ({ fromCatalogue: vi.fn(), fromFile: vi.fn(), fromLink: vi.fn() }))
vi.mock('../hooks/use-nook-cover-reader.hook', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-nook-cover-reader.hook')>()),
  useNookCoverReader: () => reader,
}))
beforeEach(() => {
  reader.fromCatalogue.mockResolvedValue(PLAIN_CHOICE)
})

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText('Title or author'), { target: { value } })
const find = async () => {
  search('harbour')
  fireEvent.click(
    await screen.findByRole('button', { name: /The Glass Harbour/ }, { timeout: 2000 }),
  )
  await screen.findAllByRole('radio', { name: /^Cover/ })
}
const addedIn = async (app: Awaited<ReturnType<typeof renderNook>>['app']) => {
  const saved = await app.getOverview()
  return saved.ok ? saved.value.books.at(-1) : undefined
}

it('finds a book, takes the edition’s pages and adds it', async () => {
  const { app, router } = await renderNook(<NookAddScreen />)
  await find()
  fireEvent.click(screen.getByRole('radio', { name: /^Cover 2/ }))
  await waitFor(() => expect(screen.getByLabelText('Pages')).toHaveValue('360'))
  fireEvent.click(screen.getByRole('radio', { name: 'Reading now' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Kobo' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Add to Reading now' }))
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/nook'))
  expect(await addedIn(app)).toMatchObject({
    title: 'The Glass Harbour',
    author: 'N. Quill',
    genre: 'Mystery',
    pages: 360,
    format: 'kobo',
    shelf: 'reading',
  })
})

it('goes on to rate a book already read', async () => {
  const { app, router } = await renderNook(<NookAddScreen />)
  await find()
  fireEvent.click(screen.getByRole('radio', { name: 'Finished' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Next: rate it' }))
  await waitFor(() => expect(router.replace).toHaveBeenCalled())
  const added = await addedIn(app)
  expect(router.replace).toHaveBeenCalledWith(`/nook/books/${added?.id}/finish`)
})

it('takes a book typed in by hand', async () => {
  const { app, router } = await renderNook(<NookAddScreen />)
  search('My Own Zine')
  press('Type it in')
  expect(screen.getByLabelText('Title')).toHaveValue('My Own Zine')
  press('Choose a cover')
  expect(await screen.findByText(/No covers found/)).toBeInTheDocument()
  press('Add to Want to read')
  await waitFor(() => expect(router.replace).toHaveBeenCalled())
  expect(await addedIn(app)).toMatchObject({ title: 'My Own Zine', author: null, pages: null })
})

it('opens a book you already have instead of adding it again', async () => {
  const searchBooks = async () => ({
    ok: true as const,
    value: [
      {
        key: null,
        title: 'the salt orchard',
        author: 'Mara Ellin',
        pages: null,
        genre: null,
        year: null,
        thumbnail: null,
      },
    ],
  })
  await renderNook(<NookAddScreen />, { client: { searchBooks } })
  search('salt')
  expect(
    await screen.findByRole('link', { name: /In your library, reading now/ }, { timeout: 2000 }),
  ).toHaveAttribute('href', `/nook/books/${SAMPLE.reading}`)
})

it('goes back a step at a time', async () => {
  await renderNook(<NookAddScreen />)
  press('Type it in')
  press('Back to search')
  expect(screen.getByRole('link', { name: 'Back to Library' })).toHaveAttribute('href', '/nook')
})

it('adds the book at once, and its cover when it comes', async () => {
  const arrived: ((cover: unknown) => void)[] = []
  reader.fromCatalogue.mockImplementation(() => new Promise((resolve) => arrived.push(resolve)))
  const { app, router } = await renderNook(<NookAddScreen />)
  await find()
  press('Add to Want to read')
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/nook'))
  const colours = { colour: '#1f6690', ink: '#eaf4fb' }
  const url = 'https://books.google.com/a'
  const cover = { input: { kind: 'link', url, ...colours }, src: url, colours }
  await waitFor(() => expect(arrived).toHaveLength(2))
  arrived.forEach((resolve) => resolve(cover))
  await waitFor(async () => expect((await addedIn(app))?.cover.url).toBe(url))
})
