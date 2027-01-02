import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackBoard } from './feedback-board'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const rows = () => screen.getAllByRole('listitem')
const tab = (name: string) => screen.findByRole('tab', { name })
// Radix picks a tab on mouse down, which a bare click event leaves out.
const pickTab = async (name: string) => userEvent.click(await tab(name))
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
    await pickTab('Backlog')
    expect(screen.getByText('Nothing in the backlog')).toBeInTheDocument()
    await getFeedbackStore().setStatus('sample-1', { status: 'backlog' })
    expect(await tab('Backlog 1')).toHaveAttribute('aria-selected', 'true')
    expect(await tab('Open 1')).toBeInTheDocument()
    expect(rows()).toHaveLength(1)
  })

  it('lists open notes under the app they are about', async () => {
    render(<FeedbackBoard apps={apps} />)
    expect(await tab('Open 2')).toHaveAttribute('aria-selected', 'true')
    expect(await tab('Closed 2')).toBeInTheDocument()
    expect(rows()).toHaveLength(2)
    const aligner = screen.getByRole('region', { name: 'Aligner Tracker 1' })
    expect(
      within(aligner).getByRole('button', { name: /^Bug: ?Sample: the compare/ }),
    ).toBeVisible()
  })

  it('has no filters, and puts the app with the newest note first', async () => {
    render(<FeedbackBoard apps={apps} />)
    await tab('Open 2')
    const names = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(names()).toEqual(['Aligner Tracker 1', 'Calendar 1'])
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    const draft = { screen: null, kind: 'idea' as const }
    await getFeedbackStore().add({ ...draft, appSlug: 'calendar', body: 'Newest of all' })
    await waitFor(() => expect(names()).toEqual(['Calendar 2', 'Aligner Tracker 1']))
    expect(rows()[0]).toHaveTextContent('Newest of all')
  })

  it('lists a follow-up with the open notes', async () => {
    await getFeedbackStore().setStatus('sample-3', { status: 'follow_up', note: 'Still no count' })
    render(<FeedbackBoard apps={apps} />)
    expect(await tab('Open 3')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Still wrong: Still no count')).toBeInTheDocument()
  })

  it('shows closed notes with how they were closed and the remark', async () => {
    render(<FeedbackBoard apps={apps} />)
    await pickTab('Closed 2')
    expect(screen.getByText('Sample: only the wearer logs trays.')).toBeInTheDocument()
    expect(screen.getByText("Won't do")).toBeInTheDocument()
    expect(screen.getByText('Sample: added the count to the Feedback tab.')).toBeInTheDocument()
  })

  it('opens a note and closes it as done with a remark, with Undo', async () => {
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/compare view should remember/)
    expect(within(sheet).getByRole('radio', { name: 'Done' })).toBeChecked()
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Remark (optional)' }), {
      target: { value: 'It remembers the tray now' },
    })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close note' }))

    expect(await tab('Open 1')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(toast).toHaveBeenCalledWith('Closed as Done', expect.anything())
    await pickTab('Closed 3')
    expect(screen.getByText('It remembers the tray now')).toBeInTheDocument()
  })

  it('closes with the remark just saved in Edit note, not the one from before', async () => {
    await getFeedbackStore().edit('sample-1', {
      kind: 'bug',
      body: 'Compare',
      remark: 'Old remark',
    })
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/Compare/)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Edit note' }))
    const form = within(sheet).getByRole('form', { name: 'Edit note' })
    fireEvent.change(within(form).getByRole('textbox', { name: 'Remark (optional)' }), {
      target: { value: 'New remark' },
    })
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(form).not.toBeInTheDocument())
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close note' }))

    await waitFor(() =>
      expect(
        getFeedbackStore()
          .getSnapshot()
          .notes?.find((note) => note.id === 'sample-1'),
      ).toMatchObject({ status: 'done', closeRemark: 'New remark' }),
    )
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
    await pickTab('Closed 2')
    const sheet = await openNote(/log my trays/)
    expect(within(sheet).getByText('Sample: only the wearer logs trays.')).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Reopen' }))
    expect(await tab('Open 3')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Opened again', expect.anything())
  })

  it('deletes a note from its sheet, with Undo', async () => {
    render(<FeedbackBoard apps={apps} />)
    const sheet = await openNote(/coloured dot/)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete note' }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    const [, options] = toast.mock.calls.find(([text]) => text === 'Note deleted')!
    ;(options as { action: { onClick: () => void } }).action.onClick()
    await waitFor(() => expect(rows()).toHaveLength(2))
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
  it("shows that app's notes only, with no app names", async () => {
    render(<FeedbackBoard appSlug="aligner" />)
    expect(await tab('Open 1')).toBeInTheDocument()
    expect(await tab('Closed 1')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.queryByText(/coloured dot/)).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Notes' })).toBeInTheDocument()
  })

  it('reads through its own list, never the hub’s', async () => {
    render(<FeedbackBoard appSlug="aligner" />)
    await tab('Open 1')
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
    await waitFor(() => expect(rows()).toHaveLength(2))
    fireEvent.click(screen.getByRole('button', { name: 'Show all 3' }))
    expect(rows()).toHaveLength(3)
  })
})
