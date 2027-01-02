import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PLAIN_CHOICE, type ChosenCover } from '../hooks/use-nook-cover-reader.hook'
import { NOOK_ERROR_COPY } from '../hooks/use-nook-store.hook'
import { renderNook } from '../nook-test-kit'
import { NookCoverPicker } from './nook-cover-picker.component'

const reader = vi.hoisted(() => ({ fromCatalogue: vi.fn(), fromFile: vi.fn(), fromLink: vi.fn() }))
vi.mock('../hooks/use-nook-cover-reader.hook', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-nook-cover-reader.hook')>()),
  useNookCoverReader: () => reader,
}))

const chosenFor = (url: string): ChosenCover => ({ ...PLAIN_CHOICE, src: url })
const HARBOUR = { title: 'The Glass Harbour', author: 'N. Quill', key: '/works/OL1W' }
const onChoose = vi.fn()
const onEdition = vi.fn()
const onBusy = vi.fn()
const open = (book: typeof HARBOUR | { title: string; author: null; key: null }, client = {}) =>
  renderNook(
    <NookCoverPicker
      book={book}
      pages={300}
      chosen={null}
      onChoose={onChoose}
      onEdition={onEdition}
      onBusy={onBusy}
    />,
    { client },
  )

beforeEach(() => {
  vi.clearAllMocks()
  reader.fromCatalogue.mockImplementation(async ({ url }) => chosenFor(url))
})

it('offers what was found with the first picked, and takes the edition of another', async () => {
  await open(HARBOUR)
  const covers = await screen.findAllByRole('radio')
  expect(covers).toHaveLength(4)
  expect(covers[0]).toBeChecked()
  await waitFor(() => expect(onChoose).toHaveBeenCalledOnce())
  fireEvent.click(screen.getByRole('radio', { name: 'Cover 2, Hardcover, 360 pages, 2022' }))
  await waitFor(() => expect(onChoose).toHaveBeenCalledTimes(2))
  expect(onEdition).toHaveBeenLastCalledWith(expect.objectContaining({ pages: 360 }))
})

it('ignores a slow cover once another was tapped', async () => {
  const waiting: ((cover: ChosenCover) => void)[] = []
  reader.fromCatalogue.mockImplementation(() => new Promise((resolve) => waiting.push(resolve)))
  await open(HARBOUR)
  fireEvent.click((await screen.findAllByRole('radio'))[1] as HTMLElement)
  waiting[1]?.(chosenFor('second'))
  waiting[0]?.(chosenFor('first'))
  await waitFor(() => expect(onChoose).toHaveBeenCalled())
  expect(onChoose.mock.calls).toEqual([[chosenFor('second')]])
  // Nothing can be saved until the one on the screen is there.
  expect(onBusy.mock.calls).toEqual([[true], [true], [false]])
})

it('says when a cover cannot be fetched', async () => {
  reader.fromCatalogue.mockResolvedValue(null)
  await open(HARBOUR)
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be fetched')
  expect(onChoose).toHaveBeenCalledWith(PLAIN_CHOICE)
  expect(onBusy).toHaveBeenLastCalledWith(false)
})

it('offers your own when nothing was found or the search is down', async () => {
  await open({ title: 'Nobody Knows It', author: null, key: null })
  expect(await screen.findByText(/No covers found/)).toBeInTheDocument()
  expect(onBusy).toHaveBeenLastCalledWith(false)
  fireEvent.click(screen.getByRole('button', { name: 'Add your own' }))
  fireEvent.click(screen.getByRole('button', { name: 'Use the plain cover' }))
  expect(onChoose).toHaveBeenCalledWith(PLAIN_CHOICE)
})

it('says when the search is down', async () => {
  await open(HARBOUR, { findCovers: async () => ({ ok: false, error: 'lookup-failed' }) })
  expect(await screen.findByText(NOOK_ERROR_COPY['lookup-failed'])).toBeInTheDocument()
})
