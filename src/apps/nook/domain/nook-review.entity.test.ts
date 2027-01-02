import { expect, it } from 'vitest'
import { finishSchema, starsLabel } from './nook-review.entity'
import { id } from './nook-samples'

const input = { bookId: id(1), finishedOn: '2027-01-02', halfStars: 7, line: ' ', isHidden: false }

it('rates in half stars, from half a star to five', () => {
  expect(finishSchema.parse(input)).toMatchObject({ halfStars: 7, line: null })
  expect(finishSchema.safeParse({ ...input, halfStars: null }).success).toBe(true)
  for (const halfStars of [0, 11, 2.5]) {
    expect(finishSchema.safeParse({ ...input, halfStars }).success).toBe(false)
  }
  expect(finishSchema.safeParse({ ...input, finishedOn: '2027-02-31' }).success).toBe(false)
})

it('says a rating in words', () => {
  expect(starsLabel(7)).toBe('3.5 stars')
  expect(starsLabel(2)).toBe('1 star')
  expect(starsLabel(1)).toBe('0.5 stars')
  expect(starsLabel(null)).toBe('Not rated')
})
