import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook, id } from '../../domain/nook-samples'
import { NookBookList } from './nook-book-list.component'

const books = [
  aBook({ title: 'Ash', shelf: 'finished', finishedOn: '2027-01-02', pages: 100 }),
  aBook({ id: id(2), title: 'Birch', shelf: 'stopped', page: 40, pages: 500, format: 'kobo' }),
  aBook({ id: id(3), title: 'Cedar', shelf: 'reading', page: 10 }),
]
const open = (props = {}) =>
  render(
    <NookBookList
      title="All books"
      back={{ href: '/nook', label: 'Back' }}
      books={books}
      reviews={[]}
      today="2027-01-10"
      empty="None yet."
      showShelf
      {...props}
    />,
  )
const titles = () =>
  screen.getAllByRole('listitem').map((item) => item.querySelector('a')?.textContent)

it('says what matters about each book', () => {
  open()
  expect(screen.getByText('100 pages, finished Jan 2')).toBeInTheDocument()
  expect(screen.getByText('Did not finish, Stopped at page 40')).toBeInTheDocument()
  expect(screen.getByText('Reading now, Page 10')).toBeInTheDocument()
})

it('searches, sorts and filters', () => {
  open()
  fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'longest' } })
  expect(titles()[0]).toContain('Birch')
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  fireEvent.change(screen.getByLabelText('Search these books'), { target: { value: 'ced' } })
  expect(titles()).toHaveLength(1)
  fireEvent.change(screen.getByLabelText('Search these books'), { target: { value: 'zzz' } })
  expect(screen.getByText('No books match.')).toBeInTheDocument()
  // Closing the search lets go of it.
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(titles()).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
  fireEvent.change(screen.getByLabelText('Format'), { target: { value: 'kobo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Show 1 book' }))
  expect(screen.getByRole('button', { name: 'Filter, 1 on' })).toBeInTheDocument()
})

it('has words for an empty shelf', () => {
  open({ books: [] })
  expect(screen.getByText('None yet.')).toBeInTheDocument()
  expect(screen.queryByLabelText('Sort')).not.toBeInTheDocument()
})
