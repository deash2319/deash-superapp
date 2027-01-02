import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { aBook } from '../../domain/nook-samples'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookBar, NookPlace, NookProgressActions } from './nook-progress.component'

const Reading = () => {
  const found = useNookBook(SAMPLE.reading)
  return (
    found && (
      <>
        <NookPlace book={found.book} />
        <NookProgressActions book={found.book} />
      </>
    )
  )
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('draws how much is read, when the length is known', () => {
  const { rerender } = render(<NookBar book={aBook({ page: 75 })} />)
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
  rerender(<NookBar book={aBook({ page: 75, pages: null })} />)
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})

it('moves ten pages or a chapter with one tap', async () => {
  await renderNook(<Reading />)
  press('+10 pages')
  press('+1 chapter')
  expect(screen.getByText('Chapter 9, page 152')).toBeInTheDocument()
})

it('sets the page, but not past the end', async () => {
  await renderNook(<Reading />)
  press('Set page')
  const page = screen.getByLabelText('Page, of 320')
  fireEvent.change(page, { target: { value: '400' } })
  expect(screen.getByRole('alert')).toHaveTextContent('ends on page 320')
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.change(page, { target: { value: '200' } })
  fireEvent.change(screen.getByLabelText('Chapter'), { target: { value: '11' } })
  press('Save')
  expect(screen.getByText('Chapter 11, page 200')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
