import { describe, expect, it } from 'vitest'
import {
  doneLabel,
  nextPosition,
  splitTodos,
  todoDraftSchema,
  type Todo,
} from './wedding-todo.entity'

const todo = (id: string, position: number, doneDay: number | null): Todo => ({
  id,
  title: id,
  isDone: doneDay !== null,
  doneAt: doneDay === null ? null : new Date(2030, 0, doneDay),
  position,
})

const todos = [todo('b', 1, null), todo('a', 0, null), todo('old', 2, 1), todo('new', 3, 5)]

describe('to-dos', () => {
  it('needs a title', () => {
    expect(todoDraftSchema.parse({ title: ' Book the church ' })).toEqual({
      title: 'Book the church',
    })
    expect(todoDraftSchema.safeParse({ title: ' ' }).success).toBe(false)
  })

  it('splits to do in order from done, latest ticked first', () => {
    const { open, done } = splitTodos(todos)
    expect(open.map((item) => item.id)).toEqual(['a', 'b'])
    expect(done.map((item) => item.id)).toEqual(['new', 'old'])
  })

  it('counts what is done and finds the next position', () => {
    expect(doneLabel(todos)).toBe('2 of 4 done')
    expect(nextPosition(todos)).toBe(4)
    expect(nextPosition([])).toBe(0)
  })
})
