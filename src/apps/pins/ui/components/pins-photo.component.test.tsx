import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PinsPhoto } from './pins-photo.component'

it('shows a photo, and takes it away when it will not load', () => {
  const { rerender } = render(<PinsPhoto src="a.jpg" alt="Ceres" />)
  fireEvent.error(screen.getByRole('img', { name: 'Ceres' }))
  expect(screen.queryByRole('img')).toBeNull()
  // Another photo gets its own chance.
  rerender(<PinsPhoto src="b.jpg" alt="Ceres" />)
  expect(screen.getByRole('img', { name: 'Ceres' })).toHaveAttribute('src', 'b.jpg')
})

it('has no picture without an address', () => {
  render(<PinsPhoto src={null} alt="Ceres" />)
  expect(screen.queryByRole('img')).toBeNull()
})
