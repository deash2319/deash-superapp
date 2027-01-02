import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { useNookBook } from './use-nook-book.hook'
import { useNookProgress } from './use-nook-progress.hook'
import type { Book } from '../../domain/nook-book.entity'

const Buttons = ({ book }: { book: Book }) => {
  const { goTo, addPages, addChapter } = useNookProgress(book)
  return (
    <>
      <p>{`${book.chapter}:${book.page}`}</p>
      <button onClick={() => void addPages()}>pages</button>
      <button onClick={() => void addChapter()}>chapter</button>
      <button onClick={() => void goTo({ page: 999, chapter: 30 })}>far</button>
    </>
  )
}
const Probe = () => {
  const found = useNookBook(SAMPLE.reading)
  return found && <Buttons book={found.book} />
}

it('counts quick taps, pages and chapters apart', async () => {
  const { app } = await renderNook(<Probe />)
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  press('pages')
  press('pages')
  press('chapter')
  expect(screen.getByText('9:162')).toBeInTheDocument()
  await expect
    .poll(async () => {
      const saved = await app.getOverview()
      const book = saved.ok && saved.value.books.find(({ id }) => id === SAMPLE.reading)
      return book && [book.chapter, book.page]
    })
    .toEqual([9, 162])
})

it('stops at the last page', async () => {
  await renderNook(<Probe />)
  fireEvent.click(screen.getByRole('button', { name: 'far' }))
  expect(screen.getByText('30:320')).toBeInTheDocument()
})
