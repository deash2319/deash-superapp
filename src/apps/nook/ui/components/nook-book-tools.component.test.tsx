import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookBookTools } from './nook-book-tools.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
beforeEach(() => vi.clearAllMocks())

const Probe = ({ id = SAMPLE.reading }: { id?: string }) => {
  const found = useNookBook(id)
  return found ? (
    <>
      <p>{found.book.shelf}</p>
      <NookBookTools book={found.book} />
    </>
  ) : (
    <p>gone</p>
  )
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('moves a book to another shelf', async () => {
  await renderNook(<Probe />)
  press('Did not finish')
  expect(screen.getByText('stopped')).toBeInTheDocument()
  press('Back to Want to read')
  expect(screen.getByText('want')).toBeInTheDocument()
})

it('removes a book, with Undo', async () => {
  const { router } = await renderNook(<Probe />)
  press('Remove book')
  expect(await screen.findByText('gone')).toBeInTheDocument()
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/nook'))
  expect(toast).toHaveBeenCalledWith('Removed The Salt Orchard', expect.anything())
  const undo = vi.mocked(toast).mock.calls[0]?.[1]?.action as { onClick: () => void } | undefined
  undo?.onClick()
  expect(await screen.findByText('reading')).toBeInTheDocument()
})

it('opens the details and lists, and leads to another cover', async () => {
  await renderNook(<Probe />)
  expect(screen.getByRole('link', { name: 'Change cover' })).toHaveAttribute(
    'href',
    `/nook/books/${SAMPLE.reading}/cover`,
  )
  press('Edit details')
  expect(screen.getByRole('dialog', { name: 'Edit details' })).toBeInTheDocument()
  press('Close')
  press('Lists')
  expect(screen.getByRole('dialog', { name: 'Lists' })).toBeInTheDocument()
})

it('does not offer to shelve a finished book', async () => {
  await renderNook(<Probe id={SAMPLE.finished} />)
  expect(screen.queryByRole('button', { name: 'Did not finish' })).not.toBeInTheDocument()
})
