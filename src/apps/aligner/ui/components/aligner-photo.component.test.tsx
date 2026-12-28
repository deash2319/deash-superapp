import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerPhoto } from './aligner-photo.component'

const PHOTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

it('shows the photo, described by its label', () => {
  render(<AlignerPhoto src={PHOTO} label="Front" />)
  expect(screen.getByRole('img', { name: 'Front' })).toHaveAttribute('src', PHOTO)
})

it('shows the label in an empty box when there is no photo', () => {
  render(<AlignerPhoto src={undefined} label="Left" />)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText('Left')).toBeInTheDocument()
})

it('shows the whole photo when asked to contain it', () => {
  render(<AlignerPhoto src={PHOTO} label="Front" fit="contain" />)
  expect(screen.getByRole('img', { name: 'Front' })).toHaveClass('object-contain')
})

it('crops to fill its box by default', () => {
  render(<AlignerPhoto src={PHOTO} label="Front" />)
  expect(screen.getByRole('img', { name: 'Front' })).toHaveClass('object-cover')
})

// A box that grows with flex-1 gets no height inside a column, which left Compare blank on 14 Dec.
it('leaves its width and growth to the caller', () => {
  const { container } = render(<AlignerPhoto src={undefined} label="Left" />)
  expect(container.firstChild).not.toHaveClass('flex-1')
})
