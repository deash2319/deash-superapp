'use client'

import { WeddingTodoDesktop } from '../components/wedding-todo-desktop.component'
import { WeddingTodoPhone } from '../components/wedding-todo-phone.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingTodos } from '../hooks/use-wedding-todos.hook'

/**
 * Things to do before the day, ticked off as they are done. One hook holds the state, above the
 * choice of layout (ADR-0021).
 */
export const WeddingTodoScreen = () => {
  const todos = useWeddingTodos()
  return useWeddingIsDesktop() ? (
    <WeddingTodoDesktop todos={todos} />
  ) : (
    <WeddingTodoPhone todos={todos} />
  )
}
