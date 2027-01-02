import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookBookSheet } from './nook-book-sheet.component'

const onClose = vi.fn()
const Probe = () => {
  const book = useNookBook(SAMPLE.reading)?.book
  if (!book) return null
  return (
    <>
      <p>{`${book.title}, ${book.pages}, ${book.genre}, ${book.format}, ${book.tags.join('+')}`}</p>
      <NookBookSheet book={book} isOpen onClose={onClose} />
    </>
  )
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save details' }))

it('corrects a book', async () => {
  await renderNook(<Probe />)
  type('Title', 'Salt')
  type('Pages', '')
  type('Genre', 'Mystery')
  type('Tags, with commas between', 'Sad, , beach')
  fireEvent.click(screen.getByRole('radio', { name: 'Paper' }))
  save()
  expect(await screen.findByText('Salt, null, Mystery, paper, sad+beach')).toBeInTheDocument()
  expect(onClose).toHaveBeenCalled()
})

it('says what is wrong', async () => {
  await renderNook(<Probe />)
  type('Pages', 'many')
  save()
  expect(screen.getByRole('alert')).toHaveTextContent('whole number')
  type('Pages', '10')
  type('Title', ' ')
  save()
  expect(screen.getByRole('alert')).toHaveTextContent('needs a title')
})
