'use client'

import { useState } from 'react'
import { GlassPanel } from '@/lib/ui/glass-panel'
import { EmptyState } from '@/lib/ui/states'
import { percentOf } from '../../domain/wedding-amount.entity'
import type { Todo } from '../../domain/wedding-todo.entity'
import type { WeddingTodos } from '../hooks/use-wedding-todos.hook'
import { WeddingDesktopPage } from './wedding-desktop-page.component'
import { SECTION, TodoEditor, TodoRow } from './wedding-todo-phone.component'

/**
 * To-do on a laptop (ADR-0021): the add line always there, then To do and Done side by side.
 * Renaming stays in the row, with Remove.
 */
export const WeddingTodoDesktop = ({ todos }: { todos: WeddingTodos }) => {
  const { data, editing, setEditing, open, done, close } = todos
  // A new key empties the add line after each task is added.
  const [added, setAdded] = useState(0)
  const rows = (list: Todo[]) =>
    list.map((todo) =>
      editing === todo.id ? (
        <TodoEditor key={todo.id} todo={todo} onClose={close} />
      ) : (
        <TodoRow key={todo.id} todo={todo} onEdit={() => setEditing(todo.id)} />
      ),
    )

  return (
    <WeddingDesktopPage
      title="To-do"
      extra={
        data.todos.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <span className="wedding-display text-[26px] font-semibold text-foreground">
              {done.length}
            </span>
            {` of ${data.todos.length} done · ${percentOf(done.length, data.todos.length)}%`}
          </p>
        )
      }
    >
      <div className="max-w-xl">
        <TodoEditor key={added} todo={null} onClose={() => setAdded(added + 1)} autoFocus={false} />
      </div>
      {data.todos.length === 0 ? (
        <EmptyState title="Nothing on the list yet" message="Add the first thing to do." />
      ) : (
        <GlassPanel className="grid grid-cols-2 items-start gap-8">
          <section aria-labelledby="todo-open-desktop">
            <h2 id="todo-open-desktop" className={SECTION}>{`To do · ${open.length}`}</h2>
            {open.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">All done.</p>
            ) : (
              rows(open)
            )}
          </section>
          <section aria-labelledby="todo-done-desktop">
            <h2 id="todo-done-desktop" className={SECTION}>{`Done · ${done.length}`}</h2>
            {done.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Nothing ticked off yet.</p>
            ) : (
              rows(done)
            )}
          </section>
        </GlassPanel>
      )}
    </WeddingDesktopPage>
  )
}
