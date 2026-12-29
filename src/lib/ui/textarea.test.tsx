import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Textarea } from './textarea'

describe('Textarea', () => {
  it('is a native textarea that passes its props on', () => {
    render(<Textarea aria-label="Notes" defaultValue="Hello" className="min-h-28" />)
    const notes = screen.getByRole('textbox', { name: 'Notes' })
    expect(notes).toHaveValue('Hello')
    expect(notes).toHaveClass('min-h-28', 'w-full')
  })
})
