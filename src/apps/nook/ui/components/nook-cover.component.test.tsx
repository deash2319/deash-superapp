import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook } from '../../domain/nook-samples'
import { NookCover } from './nook-cover.component'

it('shows the picture over a plain cover with the title on it', () => {
  const { container } = render(<NookCover book={aBook({ coverSrc: 'data:image/png;base64,A' })} />)
  expect(container.querySelector('img')).toBeInTheDocument()
  expect(screen.getByText('Tidewater')).toBeInTheDocument()
  expect(screen.getByText('R. Lane')).toBeInTheDocument()
})
