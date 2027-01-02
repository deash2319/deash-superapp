import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Note } from '../../domain/nook-note.entity'
import { NookPageEdge } from './nook-page-edge.component'

const note = (page: number | null) => ({ page }) as Note

it('marks where the reader is and each page with a note, once', () => {
  const { container } = render(
    <NookPageEdge
      book={{ page: 150, pages: 300 }}
      notes={[note(30), note(30), note(null), note(400)]}
    />,
  )
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  const places = [...container.querySelectorAll<HTMLElement>('[style*="left"]')].map(
    (each) => each.style.left,
  )
  // The number, the ribbon, then the marks; one past the end stays on the edge.
  expect(places.slice(1)).toEqual(['50%', '10%', '100%'])
})
