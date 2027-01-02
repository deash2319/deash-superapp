import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { FoundCover } from '../../domain/nook-lookup.entity'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { useNookBook } from './use-nook-book.hook'
import { useNookLateCover } from './use-nook-late-cover.hook'

const reader = vi.hoisted(() => ({ fromCatalogue: vi.fn() }))
vi.mock('./use-nook-cover-reader.hook', () => ({ useNookCoverReader: () => reader }))

const cover = (url: string): FoundCover => ({
  url,
  thumbnail: url,
  pages: 352,
  year: null,
  binding: null,
})
const LINK = 'https://books.google.com/a'
const findCovers = vi.fn(async () => ({ ok: true as const, value: [cover('first')] }))

const Probe = ({ picked = null }: { picked?: FoundCover | null }) => {
  const book = useNookBook(SAMPLE.want)?.book
  const addCover = useNookLateCover()
  return (
    book && (
      <button onClick={() => void addCover(book, { title: 'T', author: null, key: null }, picked)}>
        {book.cover.url === LINK ? `covered, ${book.pages}` : 'plain'}
      </button>
    )
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  const colours = { colour: '#0f5a5e', ink: '#f7efdb' }
  reader.fromCatalogue.mockResolvedValue({
    input: { kind: 'link', url: LINK, ...colours },
    src: LINK,
    colours,
  })
})

it('brings the cover that was being fetched, and keeps the pages typed', async () => {
  await renderNook(<Probe picked={cover('picked')} />, { client: { findCovers } })
  fireEvent.click(screen.getByRole('button'))
  expect(await screen.findByText('covered, 412')).toBeInTheDocument()
  expect(reader.fromCatalogue).toHaveBeenCalledWith(cover('picked'))
  expect(findCovers).not.toHaveBeenCalled()
})

it('looks for one when none was found yet', async () => {
  await renderNook(<Probe />, { client: { findCovers } })
  fireEvent.click(screen.getByRole('button'))
  await waitFor(() => expect(reader.fromCatalogue).toHaveBeenCalledWith(cover('first')))
})

it('leaves the plain cover when there is none to be had', async () => {
  reader.fromCatalogue.mockResolvedValue(null)
  await renderNook(<Probe />, { client: { findCovers } })
  fireEvent.click(screen.getByRole('button'))
  await waitFor(() => expect(reader.fromCatalogue).toHaveBeenCalled())
  expect(screen.getByText('plain')).toBeInTheDocument()
})
