import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackNoteForm } from './feedback-note-form'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'calendar', name: 'Calendar' },
]

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const shrink = vi.hoisted(() => vi.fn())
vi.mock('@/lib/photo/photo-shrink', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/photo/photo-shrink')>()),
  shrinkPhoto: shrink,
}))

beforeEach(async () => {
  vi.restoreAllMocks()
  toast.error.mockClear()
  await startSampleFeedback('empty').ready()
})

describe('FeedbackNoteForm', () => {
  it('asks a different question for ideas and bugs', () => {
    render(<FeedbackNoteForm appSlug="aligner" onSaved={() => {}} />)
    const note = screen.getByRole('textbox', { name: 'Note' })
    expect(screen.getByRole('radio', { name: 'Idea' })).toBeChecked()
    expect(note).toHaveAttribute('placeholder', 'What would make this better?')

    fireEvent.click(screen.getByRole('radio', { name: 'Bug' }))
    expect(note).toHaveAttribute('placeholder', 'What went wrong, and what did you expect?')
  })

  it('starts on the kind it is given, which can still be changed', () => {
    render(<FeedbackNoteForm appSlug="aligner" defaultKind="bug" onSaved={() => {}} />)
    expect(screen.getByRole('radio', { name: 'Bug' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Idea' }))
    expect(screen.getByRole('radio', { name: 'Idea' })).toBeChecked()
  })

  it('files a note about the whole app when no screens are offered', async () => {
    const onSaved = vi.fn()
    render(<FeedbackNoteForm appSlug="aligner" onSaved={onSaved} />)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Bigger ring' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(getFeedbackStore().getSnapshot().notes).toMatchObject([
      { appSlug: 'aligner', screen: null, kind: 'idea', body: 'Bigger ring' },
    ])
  })

  it('lets the hub pick which app a note is about', async () => {
    render(<FeedbackNoteForm appSlug="shell" apps={apps} onSaved={() => {}} />)
    const app = screen.getByRole('combobox', { name: 'App' })
    expect(app).toHaveValue('shell')

    fireEvent.change(app, { target: { value: 'calendar' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Public holidays' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() =>
      expect(getFeedbackStore().getSnapshot().notes).toMatchObject([{ appSlug: 'calendar' }]),
    )
  })

  it('keeps notes within the length the database takes', () => {
    render(<FeedbackNoteForm appSlug="aligner" onSaved={() => {}} />)
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveAttribute('maxLength', '2000')
  })

  it('keeps the note open when it cannot be saved', async () => {
    vi.spyOn(getFeedbackStore(), 'add').mockResolvedValue({ ok: false, error: 'unreachable' })
    const onSaved = vi.fn()
    render(<FeedbackNoteForm appSlug="aligner" onSaved={onSaved} />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Bigger ring' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not save the note. Check your connection and try again.',
      ),
    )
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('Bigger ring')
  })
})

describe('FeedbackNoteForm screenshots', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:shot')
    URL.revokeObjectURL = vi.fn()
    shrink.mockReset().mockResolvedValue({ mimeType: 'image/jpeg', base64: 'c2hvdA==' })
  })

  const attach = () =>
    fireEvent.change(screen.getByLabelText('Screenshot'), {
      target: { files: [new File(['x'], 'shot.png', { type: 'image/png' })] },
    })

  it('attaches a screenshot from the photos, shows it, and saves it with the note', async () => {
    const onSaved = vi.fn()
    render(<FeedbackNoteForm appSlug="macros" onSaved={onSaved} />)
    expect(screen.getByLabelText('Screenshot')).not.toHaveAttribute('capture')
    attach()
    expect(await screen.findByRole('img', { name: 'Screenshot to attach' })).toHaveAttribute(
      'src',
      'blob:shot',
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Chips overlap' },
    })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save note' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    const [saved] = getFeedbackStore().getSnapshot().notes!
    expect(saved?.photoPath).toMatch(/\.jpg$/)
    expect(saved?.photoUrl).toBe('data:image/jpeg;base64,c2hvdA==')
  })

  it('can take the screenshot off again before saving', async () => {
    render(<FeedbackNoteForm appSlug="macros" onSaved={() => {}} />)
    attach()
    fireEvent.click(await screen.findByRole('button', { name: 'Remove screenshot' }))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Attach a screenshot' })).toBeInTheDocument()
  })

  it('says so and will not save when the picture cannot be read', async () => {
    shrink.mockRejectedValue(new Error('bad'))
    render(<FeedbackNoteForm appSlug="macros" onSaved={() => {}} />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: 'x' } })
    attach()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read that picture')
    expect(screen.getByRole('button', { name: 'Save note' })).toBeDisabled()
  })
})
