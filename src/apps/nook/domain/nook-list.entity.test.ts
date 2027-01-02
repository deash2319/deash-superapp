import { expect, it } from 'vitest'
import { bookListsSchema, listDraftSchema } from './nook-list.entity'
import { id } from './nook-samples'

it('needs a name and one of the colours', () => {
  expect(listDraftSchema.parse({ name: ' Holiday ', colour: 'leaf' }).name).toBe('Holiday')
  expect(listDraftSchema.safeParse({ name: ' ', colour: 'leaf' }).success).toBe(false)
  expect(listDraftSchema.safeParse({ name: 'A', colour: '#fff' }).success).toBe(false)
})

it('takes the lists a book is on by id', () => {
  expect(bookListsSchema.safeParse({ bookId: id(1), listIds: [id(2)] }).success).toBe(true)
  expect(bookListsSchema.safeParse({ bookId: id(1), listIds: ['x'] }).success).toBe(false)
})
