import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LIBRARY_VIEWS, NookViewToggle } from './nook-view-toggle.component'

it('marks the open view and switches to the other', () => {
  const onChange = vi.fn()
  render(<NookViewToggle label="Show" views={LIBRARY_VIEWS} isSecond={false} onChange={onChange} />)
  expect(screen.getByRole('button', { name: 'Covers' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Shelf' }))
  expect(onChange).toHaveBeenCalledWith(true)
})
