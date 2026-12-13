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
