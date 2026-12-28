import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormTipsSheet } from './fitness-form-tips-sheet.component'

const TIPS = {
  cues: ['Feet flat', 'Shoulder blades back'],
  mistakes: ['Flaring the elbows: tuck them a little'],
  injuryNotes: [],
}

describe('FormTipsSheet', () => {
  it('stays closed until asked', () => {
    render(<FormTipsSheet exerciseName="Bench press" tips={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows loading, then the tips with the notices', () => {
    const { rerender } = render(
      <FormTipsSheet exerciseName="Bench press" tips="loading" onClose={vi.fn()} />,
    )
    const dialog = screen.getByRole('dialog', { name: 'Bench press: form tips' })
    expect(within(dialog).getByRole('status')).toBeInTheDocument()
    rerender(<FormTipsSheet exerciseName="Bench press" tips={TIPS} onClose={vi.fn()} />)
    const how = screen.getByRole('region', { name: 'How to do it' })
    expect(within(how).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('region', { name: 'Watch out for' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'With your injuries' })).not.toBeInTheDocument()
    expect(screen.getByText(/not medical advice/)).toBeInTheDocument()
    expect(screen.getByText(/Google may keep what is sent/)).toBeInTheDocument()
  })

  it('says when there are no tips', () => {
    render(<FormTipsSheet exerciseName="Squat" tips="failed" onClose={vi.fn()} />)
    expect(screen.getByText('No tips this time. Close this and try again.')).toBeInTheDocument()
  })
})
