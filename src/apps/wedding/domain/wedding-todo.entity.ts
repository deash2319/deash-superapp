import { z } from 'zod'
import { TODO_MAX_LENGTH } from './wedding.constants'

/** One thing to do before the wedding. */
export type Todo = {
  id: string
  title: string
  isDone: boolean
  doneAt: Date | null
  /** Order in the list. */
  position: number
}

export const todoDraftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Say what needs doing.')
    .max(TODO_MAX_LENGTH, `Keep it under ${TODO_MAX_LENGTH} letters.`),
})
export type TodoDraft = z.input<typeof todoDraftSchema>

/** To do in list order, then done with the latest ticked first. */
export const splitTodos = (todos: readonly Todo[]) => ({
  open: todos.filter((todo) => !todo.isDone).sort((a, b) => a.position - b.position),
  done: todos
    .filter((todo) => todo.isDone)
    .sort((a, b) => (b.doneAt?.getTime() ?? 0) - (a.doneAt?.getTime() ?? 0)),
})

/** "3 of 7 done". */
export const doneLabel = (todos: readonly Todo[]) =>
  `${todos.filter((todo) => todo.isDone).length} of ${todos.length} done`

/** The position after the last one, for a new to-do or table. */
export const nextPosition = (rows: readonly { position: number }[]) =>
  rows.reduce((highest, row) => Math.max(highest, row.position + 1), 0)
