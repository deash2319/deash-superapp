import { expect, it, vi } from 'vitest'
import { findCovers, searchBooks } from './nook-look-up.use-case'

const book = {
  key: '/works/OL1W',
  title: 'Tidewater',
  author: 'R. Lane',
  pages: 300,
  genre: null,
  year: 2024,
  thumbnail: null,
}
const failed = async () => ({ ok: false, error: 'failed' }) as const

it('searches with tidy words and lists each book once', async () => {
  const search = vi.fn(async () => ({ ok: true as const, value: [book, { ...book, key: null }] }))
  expect(await searchBooks({ search })('  tide ')).toEqual({ ok: true, value: [book] })
  expect(search).toHaveBeenCalledWith('tide')
  expect(await searchBooks({ search })('a')).toEqual({ ok: false, error: 'invalid-input' })
  expect(await searchBooks({ search: failed })('tide')).toEqual({
    ok: false,
    error: 'lookup-failed',
  })
})

it('offers covers, or says it could not look', async () => {
  const cover = { url: 'u', thumbnail: 't', pages: null, year: null, binding: null }
  const covers = async () => ({ ok: true as const, value: [cover, cover] })
  expect(await findCovers({ covers })(book)).toEqual({ ok: true, value: [cover] })
  expect(await findCovers({ covers })({ ...book, title: ' ' })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
  expect(await findCovers({ covers: failed })(book)).toEqual({ ok: false, error: 'lookup-failed' })
})
