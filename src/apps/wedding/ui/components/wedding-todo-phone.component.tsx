'use client'

import { CheckIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { percentOf } from '../../domain/wedding-amount.entity'
import { TODO_MAX_LENGTH } from '../../domain/wedding.constants'
import { todoDraftSchema, type Todo } from '../../domain/wedding-todo.entity'
import { WeddingAddButton } from './wedding-add-button.component'
import { WeddingPageHeader } from './wedding-page-header.component'
import { WeddingSummaryBand } from './wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import type { WeddingTodos } from '../hooks/use-wedding-todos.hook'

export const SECTION = 'mt-3.5 mb-1 text-xs tracking-[0.16em] text-muted-foreground uppercase'

type TodoEditorProps = {
  todo: Todo | null
  onClose: () => void
  /** Off for the desktop's add line, which is always there (ADR-0021). */
  autoFocus?: boolean
}

/** One line to add a task or rename one, with Remove for an existing task. */
export const TodoEditor = ({ todo, onClose, autoFocus = true }: TodoEditorProps) => {
  const { run } = useWeddingStore()
  const [title, setTitle] = useState(todo?.title ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = todoDraftSchema.safeParse({ title })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the task.')
    const saved = await run(
      (app) => app.saveTodo({ id: todo?.id ?? null, draft: { title } }),
      todo ? undefined : 'Task added',
    )
    if (saved) onClose()
  }

  const remove = async () => {
    if (!todo) return
    if (await run((app) => app.deleteTodo(todo.id), 'Task removed')) onClose()
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 border-b py-3">
      <Input
        aria-label={todo ? 'Task' : 'New task'}
        value={title}
        maxLength={TODO_MAX_LENGTH}
        placeholder="What needs doing?"
        // A task row only turns into this editor when tapped, so the keyboard should follow.
        autoFocus={autoFocus}
        onChange={(event) => setTitle(event.target.value)}
        className="rounded-xl bg-card"
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" className="rounded-full">
          {todo ? 'Save' : 'Add task'}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        {todo && (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto text-destructive"
            onClick={() => void remove()}
          >
            Remove
          </Button>
        )}
      </div>
    </form>
  )
}

type TodoRowProps = { todo: Todo; onEdit: () => void }

export const TodoRow = ({ todo, onEdit }: TodoRowProps) => {
  const { run } = useWeddingStore()
  return (
    <div className="flex min-h-[58px] items-center gap-1.5 border-b">
      <button
        type="button"
        aria-label={todo.isDone ? `Mark not done: ${todo.title}` : `Mark done: ${todo.title}`}
        onClick={() => void run((app) => app.setTodoDone({ id: todo.id, isDone: !todo.isDone }))}
        className="grid size-11 shrink-0 place-items-center"
      >
        <span
          className={cn(
            'grid size-6 place-items-center rounded-full border-2 border-primary',
            todo.isDone && 'bg-primary text-primary-foreground',
          )}
        >
          {todo.isDone && <CheckIcon aria-hidden className="size-4" strokeWidth={3} />}
        </span>
      </button>
      <button
        type="button"
        onClick={onEdit}
        className={cn(
          'wedding-display min-h-11 flex-1 text-left text-[21px] font-semibold',
          todo.isDone && 'font-medium text-muted-foreground line-through',
        )}
      >
        {todo.title}
      </button>
    </div>
  )
}

/** To-do on a phone: things to do before the day, ticked off as they are done. */
export const WeddingTodoPhone = ({ todos }: { todos: WeddingTodos }) => {
  const { data, editing, setEditing, open, done, close } = todos
  const rows = (list: Todo[]) =>
    list.map((todo) =>
      editing === todo.id ? (
        <TodoEditor key={todo.id} todo={todo} onClose={close} />
      ) : (
        <TodoRow key={todo.id} todo={todo} onEdit={() => setEditing(todo.id)} />
      ),
    )

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Our wedding"
        title="To-do"
        action={<WeddingAddButton onClick={() => setEditing('new')}>+ Add task</WeddingAddButton>}
      />
      <div className="flex flex-col px-6 pt-2">
        {editing === 'new' && <TodoEditor todo={null} onClose={close} />}
        {data.todos.length === 0 && editing !== 'new' ? (
          <EmptyState title="Nothing on the list yet" message="Add the first thing to do." />
        ) : (
          <>
            <section aria-labelledby="todo-open">
              <h2 id="todo-open" className={SECTION}>{`To do · ${open.length}`}</h2>
              {rows(open)}
            </section>
            {done.length > 0 && (
              <section aria-labelledby="todo-done">
                <h2 id="todo-done" className={SECTION}>{`Done · ${done.length}`}</h2>
                {rows(done)}
              </section>
            )}
          </>
        )}
      </div>
      {data.todos.length > 0 && (
        <WeddingSummaryBand label="Progress">
          <p className="text-[13px]">
            <span className="wedding-display text-[28px] font-semibold">{done.length}</span>
            {` of ${data.todos.length} done`}
          </p>
          <div
            role="progressbar"
            aria-label="Done"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentOf(done.length, data.todos.length)}
            className="mt-2 h-1.5 rounded-full bg-white/30"
          >
            <div
              className="h-1.5 rounded-full bg-(--wedding-on-hero)"
              style={{ width: `${percentOf(done.length, data.todos.length)}%` }}
            />
          </div>
        </WeddingSummaryBand>
      )}
    </main>
  )
}
