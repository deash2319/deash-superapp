import { expect, it } from 'vitest'
import {
  coversToOffer,
  withoutRepeats,
  type FoundBook,
  type FoundCover,
} from './nook-lookup.entity'

const found = (title: string, key: string): FoundBook => ({
  key,
  title,
  author: 'R. Lane',
  pages: null,
  genre: null,
  year: null,
  thumbnail: null,
})
const cover = (url: string, pages: number | null = null): FoundCover => ({
  url,
  thumbnail: url,
  pages,
  year: null,
  binding: null,
})

it('lists a book once, as it was first found', () => {
  const books = [found('Tidewater', 'a'), found('TIDEWATER', 'b'), found('Other', 'c')]
  expect(withoutRepeats(books).map((book) => book.key)).toEqual(['a', 'c'])
})

it('offers up to five covers, each once, keeping the edition that knows its pages', () => {
  const covers = ['a', 'b', 'c', 'd', 'e', 'f'].map((url) => cover(url))
  expect(coversToOffer([...covers, cover('a', 384)]).map(({ url, pages }) => [url, pages])).toEqual(
    [
      ['a', 384],
      ['b', null],
      ['c', null],
      ['d', null],
      ['e', null],
    ],
  )
})
