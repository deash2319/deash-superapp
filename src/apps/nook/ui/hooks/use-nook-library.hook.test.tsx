import { screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { MOCK_OTHER_ID } from '../../server/nook.container'
import { renderNook, setSampleDay } from '../nook-test-kit'
import { useNookLibrary } from './use-nook-library.hook'

beforeAll(setSampleDay)
afterAll(() => vi.useRealTimers())

const Probe = ({ owner }: { owner?: string }) => {
  const library = useNookLibrary(owner)
  return (
    <p>
      {JSON.stringify([
        library.isYours,
        library.reading.map((book) => book.title),
        library.streak,
        library.lists.map((list) => list.books.length),
        library.today,
      ])}
    </p>
  )
}

it('keeps each person’s side apart', async () => {
  await renderNook(
    <>
      <Probe />
      <Probe owner={MOCK_OTHER_ID} />
    </>,
  )
  expect(screen.getByText('[true,["The Salt Orchard"],6,[2,1],"2027-06-15"]')).toBeInTheDocument()
  expect(screen.getByText('[false,["Small Hours"],1,[],"2027-06-15"]')).toBeInTheDocument()
})
