import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook, id } from '../../domain/nook-samples'
import { renderNook } from '../nook-test-kit'
import { NookNow } from './nook-now.component'

const book = aBook({ shelf: 'reading', page: 60, chapter: 3 })

it('opens the book and updates its page', async () => {
  await renderNook(<NookNow book={book} isYours />)
  expect(screen.getByRole('link', { name: 'Open Tidewater' })).toHaveAttribute(
    'href',
    `/nook/books/${id(1)}`,
  )
  expect(screen.getByText('Chapter 3, page 60')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Update page' })).toBeInTheDocument()
})

it('only shows the other person’s', async () => {
  await renderNook(<NookNow book={book} isYours={false} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
