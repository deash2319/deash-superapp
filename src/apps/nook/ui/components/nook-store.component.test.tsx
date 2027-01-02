import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { NOOK_ERROR_COPY, NOOK_UNEXPECTED_COPY, useNookStore } from '../hooks/use-nook-store.hook'
import { SAMPLE, setSampleDay } from '../nook-test-kit'
import { createMockNookClient, NookStore } from './nook-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(setSampleDay)
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const Probe = () => {
  const { data, run, restart } = useNookStore()
  const page = data.books.find((book) => book.id === SAMPLE.reading)?.page
  return (
    <>
      <p>{`${data.books.length} books, page ${page}`}</p>
      <button
        onClick={() =>
          void run(
            (app) =>
              app.setProgress({
                bookId: SAMPLE.reading,
                page: 150,
                chapter: 8,
                today: '2027-06-15',
              }),
            {
              success: 'Moved',
              show: (current) => ({
                ...current,
                books: current.books.map((book) =>
                  book.id === SAMPLE.reading ? { ...book, page: 150 } : book,
                ),
              }),
            },
          )
        }
      >
        Move
      </button>
      {restart && <button onClick={() => restart('empty')}>Empty</button>}
    </>
  )
}

it('shows a change at once, and says it worked', async () => {
  render(
    <NookStore start="sample">
      <Probe />
    </NookStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Move' }))
  expect(screen.getByText(/page 150$/)).toBeInTheDocument()
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Moved'))
  expect(screen.getByText(/page 150$/)).toBeInTheDocument()
})

it('puts a change that failed back as it was saved, and says why', async () => {
  const client = {
    ...createMockNookClient('sample'),
    setProgress: async () => ({ ok: false, error: 'not-yours' }) as const,
  }
  render(
    <NookStore start="sample" client={client}>
      <Probe />
    </NookStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Move' }))
  expect(await screen.findByText(/page 142$/)).toBeInTheDocument()
  expect(toast.error).toHaveBeenCalledWith(NOOK_ERROR_COPY['not-yours'])
})

it('says so when it cannot load, and tries again', async () => {
  const sample = createMockNookClient('sample')
  const getOverview = vi.fn(sample.getOverview).mockRejectedValueOnce(new Error('offline'))
  render(
    <NookStore start="sample" client={{ ...sample, getOverview }}>
      <Probe />
    </NookStore>,
  )
  expect(await screen.findByText(NOOK_UNEXPECTED_COPY)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/books, page 142$/)).toBeInTheDocument()
})

it('opens on what the server read, without loading', async () => {
  const sample = createMockNookClient('sample')
  const initial = await sample.getOverview()
  const getOverview = vi.fn(sample.getOverview)
  render(
    <NookStore
      start="database"
      client={{ ...sample, getOverview }}
      initial={initial.ok ? initial.value : null}
    >
      <Probe />
    </NookStore>,
  )
  expect(screen.getByText(/books, page 142$/)).toBeInTheDocument()
  expect(getOverview).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Empty' })).not.toBeInTheDocument()
})

it('can start the sample empty', async () => {
  render(
    <NookStore start="sample">
      <Probe />
    </NookStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText(/^0 books/)).toBeInTheDocument()
})
