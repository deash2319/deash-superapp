'use client'

import { useState } from 'react'
import { splitTodos } from '../../domain/wedding-todo.entity'
import { useWeddingStore } from './use-wedding-store.hook'

/**
 * What To-do shows (ADR-0021): the tasks to do and done, and which one is being renamed ('new'
 * for the phone's add line). The phone and desktop views only draw it.
 */
export const useWeddingTodos = () => {
  const { data } = useWeddingStore()
  const [editing, setEditing] = useState<string | null>(null)
  const { open, done } = splitTodos(data.todos)
  return { data, editing, setEditing, open, done, close: () => setEditing(null) }
}

export type WeddingTodos = ReturnType<typeof useWeddingTodos>
