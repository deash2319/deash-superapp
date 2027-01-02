import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook, id, ME } from '../../domain/nook-samples'
import { NookCoversRow } from './nook-covers-row.component'

it('leads to the whole shelf and to each book, with its stars', () => {
  const review = {
    id: id(9),
    ownerId: ME,
    bookId: id(1),
    halfStars: 8,
    line: null,
    isHidden: false,
  }
  render(
    <NookCoversRow
      title="Finished"
      href="/nook/shelf/finished"
      books={[aBook(), aBook({ id: id(2), title: 'Other' })]}
      reviews={[review]}
    />,
  )
  expect(screen.getByRole('link', { name: 'Finished, 2 books, see all' })).toHaveAttribute(
    'href',
    '/nook/shelf/finished',
  )
  expect(screen.getByRole('link', { name: 'Tidewater' })).toHaveAttribute(
    'href',
    `/nook/books/${id(1)}`,
  )
  expect(screen.getAllByRole('img')).toHaveLength(1)
})
