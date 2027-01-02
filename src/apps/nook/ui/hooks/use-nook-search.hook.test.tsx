import { fireEvent, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { renderNook } from '../nook-test-kit'
import { NOOK_ERROR_COPY } from './use-nook-store.hook'
import { useNookSearch } from './use-nook-search.hook'

const Probe = () => {
  const [typed, setTyped] = useState('')
  const { books, error, isSearching, isEmpty } = useNookSearch(typed)
  return (
    <>
      <input aria-label="words" value={typed} onChange={(event) => setTyped(event.target.value)} />
      <p>
        {[books.map((book) => book.title), error, isSearching && 'busy', isEmpty && 'none']
          .flat()
          .filter(Boolean)
          .join('|') || 'quiet'}
      </p>
    </>
  )
}
const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('words'), { target: { value } })

it('asks once the typing stops, and only for three letters or more', async () => {
  const searchBooks = vi.fn(async () => ({ ok: true as const, value: [] }))
  await renderNook(<Probe />, { client: { searchBooks } })
  type('gl')
  expect(screen.getByText('quiet')).toBeInTheDocument()
  type('gla')
  type('glass')
  expect(screen.getByText('busy')).toBeInTheDocument()
  expect(await screen.findByText('none', {}, { timeout: 2000 })).toBeInTheDocument()
  expect(searchBooks.mock.calls).toEqual([['glass']])
})

it('shows what was found, or why nothing could be', async () => {
  await renderNook(<Probe />)
  type('glass')
  expect(
    await screen.findByText('The Glass Harbour|Glass Houses', {}, { timeout: 2000 }),
  ).toBeInTheDocument()
})

it('says when the catalogue does not answer', async () => {
  const searchBooks = async () => ({ ok: false as const, error: 'lookup-failed' as const })
  await renderNook(<Probe />, { client: { searchBooks } })
  type('glass')
  expect(
    await screen.findByText(NOOK_ERROR_COPY['lookup-failed'], {}, { timeout: 2000 }),
  ).toBeInTheDocument()
})
