import { describe, expect, it } from 'vitest'
import type { Todo } from '../domain/wedding-todo.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteTodo, saveTodo, setTodoDone } from './wedding-save-todo.use-case'

const now = new Date(2030, 4, 1, 9)

describe('to-dos', () => {
  it('adds at the end, renames, ticks off and puts back', async () => {
    const todos = createMemoryRowRepository<Todo>([
      { id: 'a', title: 'A', isDone: false, doneAt: null, position: 4 },
    ])
    const save = saveTodo({ todos, newId: () => 'b' })
    expect(await save({ id: null, draft: { title: 'Book the church' } })).toEqual({
      ok: true,
      value: { id: 'b', title: 'Book the church', isDone: false, doneAt: null, position: 5 },
    })
    await save({ id: 'b', draft: { title: 'Book the chapel' } })
    expect(await todos.findById('b')).toMatchObject({ title: 'Book the chapel', position: 5 })

    const done = setTodoDone({ todos, now: () => now })
    expect(await done({ id: 'b', isDone: true })).toMatchObject({
      ok: true,
      value: { isDone: true, doneAt: now },
    })
    expect(await done({ id: 'b', isDone: false })).toMatchObject({
      ok: true,
      value: { isDone: false, doneAt: null },
    })
  })

  it('refuses bad input and unknown to-dos, and removes one', async () => {
    const todos = createMemoryRowRepository<Todo>()
    expect(await saveTodo({ todos, newId: () => 'x' })({ id: null, draft: { title: '' } })).toEqual(
      { ok: false, error: 'invalid-input' },
    )
    expect(
      await saveTodo({ todos, newId: () => 'x' })({ id: 'gone', draft: { title: 'A' } }),
    ).toEqual({ ok: false, error: 'not-found' })
    expect(await setTodoDone({ todos, now: () => now })({ id: 'gone', isDone: true })).toEqual({
      ok: false,
      error: 'not-found',
    })
    await saveTodo({ todos, newId: () => 'x' })({ id: null, draft: { title: 'A' } })
    expect(await deleteTodo({ todos })('x')).toEqual({ ok: true, value: undefined })
    expect(await deleteTodo({ todos })('x')).toEqual({ ok: false, error: 'not-found' })
  })
})
