import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  nextPosition,
  todoDraftSchema,
  type Todo,
  type TodoDraft,
} from '../domain/wedding-todo.entity'
import type { Clock, NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type TodoDeps = Pick<WeddingRepositories, 'todos'> & { newId: NewId; now: Clock }

export type TodoInput = { id: string | null; draft: TodoDraft }

/** Adds a to-do at the end of the list, or renames one. */
export const saveTodo =
  ({ todos, newId }: Omit<TodoDeps, 'now'>) =>
  async ({ id, draft }: TodoInput): Promise<Result<Todo, WeddingError>> => {
    const parsed = todoDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await todos.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    const todo: Todo = existing
      ? { ...existing, title: parsed.data.title }
      : {
          id: newId(),
          title: parsed.data.title,
          isDone: false,
          doneAt: null,
          position: nextPosition(await todos.list()),
        }
    await todos.save(todo)
    return { ok: true, value: todo }
  }

/** Ticks a to-do off, or puts it back to do. */
export const setTodoDone =
  ({ todos, now }: Omit<TodoDeps, 'newId'>) =>
  async ({ id, isDone }: { id: string; isDone: boolean }): Promise<Result<Todo, WeddingError>> => {
    const todo = await todos.findById(id)
    if (!todo) return { ok: false, error: 'not-found' }
    const changed: Todo = { ...todo, isDone, doneAt: isDone ? now() : null }
    await todos.save(changed)
    return { ok: true, value: changed }
  }

export const deleteTodo =
  ({ todos }: Pick<TodoDeps, 'todos'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await todos.findById(id))) return { ok: false, error: 'not-found' }
    await todos.softDelete(id)
    return { ok: true, value: undefined }
  }
