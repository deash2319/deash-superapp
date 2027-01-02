import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { NookNotHere } from './nook-not-here.component'

it('says what is missing and leads home', () => {
  render(<NookNotHere what="list" />)
  expect(screen.getByText('This list is not here')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to Library' })).toHaveAttribute('href', '/nook')
})
