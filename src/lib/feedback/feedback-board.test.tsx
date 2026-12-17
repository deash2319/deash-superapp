import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackBoard, kindForNewNote } from './feedback-board'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const cards = () => within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('listitem')
const openNote = async (text: RegExp | string) => {
  fireEvent.click(await screen.findByRole('button', { name: text }))
  return screen.findByRole('dialog')
}

beforeEach(async () => {
  vi.restoreAllMocks()
  toast.mockClear()
  toast.error.mockClear()
  await startSampleFeedback('sample').ready()
})

describe('FeedbackBoard on the hub', () => {
  it('shows parked notes in Backlog, with an empty state until there are some', async () => {
    render(<FeedbackBoard apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Backlog (0)' }))
    expect(screen.getByText('Nothing in the backlog')).toBeInTheDocument()
    await getFeedbackStore().setStatus('sample-1', { status: 'backlog' })
    expect(await screen.findByRole('radio', { name: 'Backlog (1)' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Open (1)' })).toBeInTheDocument()
    expect(within(cards()[0]!).getByText('Backlog')).toBeInTheDocument()
  })

  it('lists open notes with their kind, app and screen', async () => {
    render(<FeedbackBoard apps={apps} />)
    expect(await screen.findByRole('radio', { name: 'Open (2)' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Closed (2)' })).toBeInTheDocument()
    expect(cards()).toHaveLength(2)
    expect(within(cards()[0]!).getByText('Bug')).toBeInTheDocument()
    expect(screen.getByText('Aligner Tracker · Photos')).toBeInTheDocument()
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('narrows the list to bugs, or to one app', async () => {
    render(<FeedbackBoard apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Bugs' }))
    expect(cards()).toHaveLength(1)

    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by app' }), {
      target: { value: 'calendar' },
    })
    expect(cards()).toHaveLength(1)
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('tells the page which kind and app it is filtered to', async () => {
    const onFilterChange = vi.fn()
    render(<FeedbackBoard apps={apps} onFilterChange={onFilterChange} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Bugs' }))
    expect(onFilterChange).toHaveBeenLastCalledWith({ kind: 'bug', appSlug: '' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by app' }), {
      target: { value: 'aligner' },
    })
    expect(onFilterChange).toHaveBeenLastCalledWith({ kind: 'bug', appSlug: 'aligner' })
  })

  it('lists a follow-up with the open notes', async () => {
    await getFeedbackStore().setStatus('sample-3', { status: 'follow_up', note: 'Still no count' })
    render(<FeedbackBoard apps={apps} />)
    expect(await screen.findByRole('radio', { name: 'Open (3)' })).toBeChecked()
    expect(screen.getByText('Still wrong: Still no count')).toBeInTheDocument()
  })

  it('shows closed notes with how they were closed and the remark', async () => {
    render(<FeedbackBoard apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Closed (2)' }))
    expect(screen.getByText('Sample: only the wearer logs trays.')).toBeInTheDocument()
    expect(screen.getByText("Won't do")).toBeInTheDocument()
    expect(screen.getByText('Done')).toBeInTheDocument()
  })

  it('opens a note and closes it as done with a remark, with Undo', async () => {
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/compare view should remember/)
    expect(within(sheet).getByRole('radio', { name: 'Done' })).toBeChecked()
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Remark (optional)' }), {
      target: { value: 'It remembers the tray now' },
    })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close note' }))

    expect(await screen.findByRole('radio', { name: 'Open (1)' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(toast).toHaveBeenCalledWith('Closed as Done', expect.anything())
    fireEvent.click(screen.getByRole('radio', { name: 'Closed (3)' }))
    expect(screen.getByText('It remembers the tray now')).toBeInTheDocument()
  })

  it("needs a remark before closing as won't do", async () => {
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/coloured dot/)
    fireEvent.click(within(sheet).getByRole('radio', { name: "Won't do" }))
    const close = within(sheet).getByRole('button', { name: 'Close note' })
    expect(close).toBeDisabled()
    fireEvent.change(within(sheet).getByRole('textbox', { name: /needed for won’t do/ }), {
      target: { value: 'The week view is busy enough' },
    })
    fireEvent.click(close)
    await waitFor(() =>
      expect(
        getFeedbackStore()
          .getSnapshot()
          .notes?.find((note) => note.id === 'sample-2'),
      ).toMatchObject({ status: 'wont_do', closeRemark: 'The week view is busy enough' }),
    )
  })

  it('opens a closed note again', async () => {
    render(<FeedbackBoard apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Closed (2)' }))
    const sheet = await openNote(/log my trays/)
    expect(within(sheet).getByText('Sample: only the wearer logs trays.')).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Reopen' }))
    expect(await screen.findByRole('radio', { name: 'Open (3)' })).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Opened again', expect.anything())
  })

  it('deletes a note from its sheet, with Undo', async () => {
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/coloured dot/)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete note' }))
    await waitFor(() => expect(cards()).toHaveLength(1))
    const [, options] = toast.mock.calls.find(([text]) => text === 'Note deleted')!
    ;(options as { action: { onClick: () => void } }).action.onClick()
    await waitFor(() => expect(cards()).toHaveLength(2))
  })

  it('says so when a change cannot reach the database', async () => {
    vi.spyOn(getFeedbackStore(), 'remove').mockResolvedValue({ ok: false, error: 'unreachable' })
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/coloured dot/)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete note' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not reach the database. Check your connection and try again.',
      ),
    )
  })

  it('offers to try again when the notes could not be read', () => {
    vi.spyOn(getFeedbackStore(), 'getSnapshot').mockReturnValue({ notes: null, hasFailed: true })
    const reload = vi.spyOn(getFeedbackStore(), 'reload').mockResolvedValue()
    render(<FeedbackBoard apps={apps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reload).toHaveBeenCalled()
  })

  it('says when nothing is open', async () => {
    await startSampleFeedback('empty').ready()
    render(<FeedbackBoard apps={apps} />)
    expect(await screen.findByText('Nothing open')).toBeInTheDocument()
  })
})

describe("FeedbackBoard in one app's Settings", () => {
  it("shows that app's notes only, with no way to pick another app", async () => {
    render(<FeedbackBoard appSlug="aligner" />)
    expect(await screen.findByRole('radio', { name: 'Open (1)' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Closed (1)' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Filter by app' })).not.toBeInTheDocument()
    expect(screen.queryByText(/coloured dot/)).not.toBeInTheDocument()
    expect(screen.getByText('Photos')).toBeInTheDocument()
  })

  it('reads through its own list, never the hub’s', async () => {
    render(<FeedbackBoard appSlug="aligner" />)
    await screen.findByRole('radio', { name: 'Open (1)' })
    expect(
      getFeedbackStore('aligner')
        .getSnapshot()
        .notes?.map((note) => note.appSlug),
    ).toEqual(['aligner', 'aligner'])
  })

  it('shows the first notes, then all of them on request', async () => {
    await startSampleFeedback('empty').ready()
    const store = getFeedbackStore('aligner')
    for (const body of ['One', 'Two', 'Three'])
      await store.add({ appSlug: 'aligner', screen: null, kind: 'idea', body })
    render(<FeedbackBoard appSlug="aligner" limit={2} />)
    await waitFor(() => expect(cards()).toHaveLength(2))
    fireEvent.click(screen.getByRole('button', { name: 'Show all 3' }))
    expect(cards()).toHaveLength(3)
  })
})

describe('kindForNewNote', () => {
  it('is a bug while looking at bugs, otherwise an idea', () => {
    expect(kindForNewNote('bug')).toBe('bug')
    expect(kindForNewNote('idea')).toBe('idea')
    expect(kindForNewNote('all')).toBe('idea')
  })
})
