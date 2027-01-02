import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookNoteSheet } from './nook-note-sheet.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const onClose = vi.fn()
const Probe = ({ at }: { at: number | null }) => {
  const found = useNookBook(SAMPLE.reading)
  if (!found) return null
  const note = at === null ? null : (found.notes[at] ?? null)
  return (
    <>
      <p>{found.notes.map((each) => `${each.quote ?? each.body}:${each.isHidden}`).join('|')}</p>
      <NookNoteSheet book={found.book} note={note} partnerName="Ash" isOpen onClose={onClose} />
    </>
  )
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => vi.clearAllMocks())

it('starts where the reader is and saves a private line', async () => {
  await renderNook(<Probe at={null} />)
  expect(screen.getByLabelText('Page, if you know it')).toHaveValue('142')
  press('Save note')
  expect(screen.getByRole('alert')).toHaveTextContent('Write something first.')
  fireEvent.change(screen.getByLabelText('The line'), { target: { value: 'New line' } })
  fireEvent.click(screen.getByRole('switch', { name: 'Ash can see this' }))
  press('Save note')
  expect(await screen.findByText(/New line:true/)).toBeInTheDocument()
  expect(onClose).toHaveBeenCalled()
})

it('asks only what the kind of note needs', async () => {
  await renderNook(<Probe at={null} />)
  fireEvent.click(screen.getByRole('radio', { name: 'Chapter' }))
  expect(screen.queryByLabelText('The line')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'Whole book' }))
  expect(
    screen.queryByLabelText(/Chapter/, { selector: 'input[inputmode]' }),
  ).not.toBeInTheDocument()
})

it('deletes a note, with Undo', async () => {
  await renderNook(<Probe at={0} />)
  press('Delete note')
  expect(screen.queryByText(/Is the brother lying/, { selector: 'p' })).not.toBeInTheDocument()
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Note deleted', expect.anything()))
  const undo = vi.mocked(toast).mock.calls[0]?.[1]?.action as { onClick: () => void } | undefined
  undo?.onClick()
  expect(await screen.findByText(/Is the brother lying/, { selector: 'p' })).toBeInTheDocument()
})
