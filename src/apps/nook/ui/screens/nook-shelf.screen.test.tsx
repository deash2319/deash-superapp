import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderNook } from '../nook-test-kit'
import { NookShelfScreen } from './nook-shelf.screen'

it('shows one shelf', async () => {
  await renderNook(<NookShelfScreen shelf="finished" />)
  expect(screen.getByRole('heading', { level: 1, name: 'Finished' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

it('shows every book, ready to search', async () => {
  await renderNook(<NookShelfScreen shelf="all" />)
  expect(screen.getByLabelText('Search these books')).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(7)
})

it('shows the other person’s, with the way back to them', async () => {
  await renderNook(<NookShelfScreen shelf="all" isTheirs />)
  expect(screen.getByRole('heading', { level: 1, name: 'Sam’s books' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Sam’s books' })).toHaveAttribute(
    'href',
    '/nook/theirs',
  )
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
})

it('knows no other shelf', async () => {
  await renderNook(<NookShelfScreen shelf="attic" />)
  expect(screen.getByText('This shelf is not here')).toBeInTheDocument()
})
