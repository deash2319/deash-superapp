import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook, id } from '../../domain/nook-samples'
import { renderNook } from '../nook-test-kit'
import { NookBoard, NookNowBoard } from './nook-board.component'

it('stands spines on a shelf that opens in full', async () => {
  const books = [1, 2, 3].map((at) => aBook({ id: id(at), title: `Book ${at}` }))
  await renderNook(<NookBoard title="Want to read" href="/nook/shelf/want" books={books} />)
  const shelf = within(screen.getByRole('region', { name: 'Want to read' }))
  expect(shelf.getByRole('link', { name: 'Want to read 3 books' })).toHaveAttribute(
    'href',
    '/nook/shelf/want',
  )
  expect(shelf.getByRole('link', { name: 'Book 2' })).toHaveAttribute(
    'href',
    `/nook/books/${id(2)}`,
  )
})

it('has the book being read face out', async () => {
  const book = aBook({ shelf: 'reading', page: 60 })
  await renderNook(<NookNowBoard book={book} isYours streak="Day 1 of a new streak." />)
  expect(screen.getByText('Page 60')).toBeInTheDocument()
  expect(screen.getByText('Day 1 of a new streak.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Update page' })).toBeInTheDocument()
})
