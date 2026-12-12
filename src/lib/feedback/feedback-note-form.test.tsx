import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackNoteForm } from './feedback-note-form'
import { getFeedbackStore } from './use-feedback.hook'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'calendar', name: 'Calendar' },
]

beforeEach(async () => {
  await getFeedbackStore().restart('empty')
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

  it('files a note about the whole app when no screens are offered', async () => {
    const onSaved = vi.fn()
    render(<FeedbackNoteForm appSlug="aligner" onSaved={onSaved} />)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Bigger ring' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(getFeedbackStore().getSnapshot()).toMatchObject([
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
      expect(getFeedbackStore().getSnapshot()).toMatchObject([{ appSlug: 'calendar' }]),
    )
  })

  it('keeps notes within the length the database takes', () => {
    render(<FeedbackNoteForm appSlug="aligner" onSaved={() => {}} />)
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveAttribute('maxLength', '2000')
  })
})
