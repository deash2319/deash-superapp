import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { useNookBook } from './use-nook-book.hook'

const Probe = ({ id }: { id: string }) => {
  const found = useNookBook(id)
  return (
    <p>
      {found
        ? `${found.book.title}, ${found.isYours}, ${found.notes.map((note) => note.chapter)}, ${found.quote?.page}, ${found.review?.halfStars}`
        : 'not here'}
    </p>
  )
}

it('gathers a book with its notes in order, its newest quote and its rating', async () => {
  await renderNook(
    <>
      <Probe id={SAMPLE.reading} />
      <Probe id={SAMPLE.finished} />
      <Probe id={SAMPLE.theirs} />
      <Probe id="gone" />
    </>,
  )
  expect(screen.getByText('The Salt Orchard, true, 2,7,8, 140, undefined')).toBeInTheDocument()
  expect(screen.getByText('The Understudy, true, , undefined, 7')).toBeInTheDocument()
  expect(screen.getByText('Small Hours, false, , 12, undefined')).toBeInTheDocument()
  expect(screen.getByText('not here')).toBeInTheDocument()
})
