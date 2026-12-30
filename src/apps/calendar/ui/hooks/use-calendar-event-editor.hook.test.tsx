import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { draftOf, type CalendarEvent, type EventOnDay } from '../../domain/calendar-event.entity'
import { createCalendarMocks, createMockCalendarContainer } from '../../server/calendar.container'
import { CalendarStore } from '../components/calendar-store.component'
import { useCalendarEventEditor } from './use-calendar-event-editor.hook'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const find = (id: string): CalendarEvent => {
  const event = data.events.find((item) => item.id === id)
  if (!event) throw new Error(`The sample calendar has no ${id}`)
  return event
}
const dinner = find('mock-dinner')
const onDay = (event: CalendarEvent): EventOnDay => ({ event, day: event.startsAt })

const onClose = vi.fn()
const onReopen = vi.fn()

/** The sheet's editor on this phone; `backend` is the calendar both phones share. */
const setUp = () => {
  const backend = createMockCalendarContainer('sample', now)
  const hook = renderHook(
    ({ opened }: { opened: EventOnDay | null }) =>
      useCalendarEventEditor({ opened, onClose, onReopen }),
    {
      initialProps: { opened: onDay(dinner) },
      wrapper: ({ children }: { children: ReactNode }) => (
        <CalendarStore live={backend} initial={data}>
          {children}
        </CalendarStore>
      ),
    },
  )
  const editor = () => hook.result.current
  const type = (title: string) => act(() => editor().set('title', title))
  const stored = async () => {
    const loaded = await backend.load()
    return loaded.ok ? loaded.value.events.find(({ id }) => id === dinner.id) : undefined
  }
  const other = {
    rename: (title: string) =>
      backend.saveEvent({
        id: dinner.id,
        draft: { ...draftOf(dinner), title },
        was: draftOf(dinner),
      }),
    remove: () => backend.deleteEvents([dinner.id]),
  }
  return { backend, hook, editor, type, stored, other }
}

beforeEach(() => vi.clearAllMocks())

describe('leaving', () => {
  it('closes straight away when nothing was typed', () => {
    const { editor } = setUp()
    act(() => editor().start())
    act(() => editor().leave('close'))
    expect(editor().isAsking).toBe(false)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not ask once what was typed is typed back', () => {
    const { editor, type } = setUp()
    act(() => editor().start())
    type('dinner')
    type('dinner date')
    act(() => editor().leave('close'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('asks first when something was typed, and keeps it', () => {
    const { editor, type } = setUp()
    act(() => editor().start())
    type('late dinner')
    act(() => editor().leave('close'))
    expect(editor().isAsking).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
    act(() => editor().keepEditing())
    expect(editor().isAsking).toBe(false)
    expect(editor().form?.title).toBe('late dinner')
  })

  it('on Discard closes the sheet, or for Cancel goes back to the event', () => {
    const { editor, type } = setUp()
    act(() => editor().start())
    type('late dinner')
    act(() => editor().leave('cancel'))
    act(() => editor().discard())
    expect(editor().form).toBeNull()
    expect(onClose).not.toHaveBeenCalled()

    act(() => editor().start())
    type('late dinner')
    act(() => editor().leave('close'))
    act(() => editor().discard())
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('picking another event', () => {
  const dentist = onDay(find('mock-dentist'))

  it('shows it straight away when nothing was typed, and starts clean on coming back', () => {
    const { editor, hook } = setUp()
    act(() => editor().start())
    hook.rerender({ opened: dentist })
    expect(editor()).toMatchObject({ form: null, isAsking: false, event: { title: 'dentist' } })
    hook.rerender({ opened: onDay(dinner) })
    expect(editor()).toMatchObject({ form: null, event: { title: 'dinner date' } })
  })

  it('asks over unsaved changes: keeping goes back, discarding goes on', () => {
    const { editor, hook, type } = setUp()
    const first = hook.result.current.opened
    act(() => editor().start())
    type('late dinner')
    hook.rerender({ opened: dentist })
    expect(editor()).toMatchObject({ isAsking: true, event: { title: 'dinner date' } })
    act(() => editor().keepEditing())
    expect(onReopen).toHaveBeenCalledExactlyOnceWith(first)

    act(() => editor().discard())
    expect(editor()).toMatchObject({ form: null, isAsking: false, event: { title: 'dentist' } })
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('saving', () => {
  it('stays open and busy until the answer comes, then shows the event', async () => {
    const { editor, type, stored } = setUp()
    act(() => editor().start())
    type('late dinner')
    let saving: Promise<void> | undefined
    act(() => {
      saving = editor().submit()
    })
    expect(editor()).toMatchObject({ isBusy: true, form: { title: 'late dinner' } })
    await act(async () => saving)
    expect(editor()).toMatchObject({ isBusy: false, form: null, event: { title: 'late dinner' } })
    expect((await stored())?.title).toBe('late dinner')
    expect(toast).toHaveBeenCalledWith('Saved late dinner', expect.anything())
  })

  it('says what is wrong with the form and sends nothing', async () => {
    const { editor, backend } = setUp()
    const save = vi.spyOn(backend, 'saveEvent')
    act(() => editor().start())
    act(() => editor().set('link', 'burntends.com.sg'))
    await act(() => editor().submit())
    expect(editor().error).toBe('Links start with http:// or https://.')
    expect(save).not.toHaveBeenCalled()
  })

  it('keeps the form when the server cannot be reached', async () => {
    const { editor, type, backend } = setUp()
    vi.spyOn(backend, 'saveEvent').mockRejectedValue(new Error('offline'))
    act(() => editor().start())
    type('late dinner')
    await act(() => editor().submit())
    expect(editor()).toMatchObject({
      error: 'Could not save that. Check your connection and try again.',
      form: { title: 'late dinner' },
      isBusy: false,
    })
  })

  it('says so when a save they walked away from was not kept', async () => {
    const { editor, type, backend } = setUp()
    let answer: (result: { ok: false; error: 'signed-out' }) => void = () => undefined
    vi.spyOn(backend, 'saveEvent').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    act(() => editor().start())
    type('late dinner')
    let saving: Promise<void> | undefined
    act(() => {
      saving = editor().submit()
    })
    act(() => editor().leave('close'))
    act(() => editor().discard())
    await act(async () => {
      answer({ ok: false, error: 'signed-out' })
      await saving
    })
    expect(toast.error).toHaveBeenCalledWith('You were signed out. Sign in again to save this.')
    expect(editor().error).toBeNull()
  })
})

describe('when the other person changed it', () => {
  const clash = async () => {
    const set = setUp()
    act(() => set.editor().start())
    set.type('mine')
    await set.other.rename('theirs')
    await act(() => set.editor().submit())
    return set
  }

  it('saves nothing, and shows theirs beside yours', async () => {
    const { editor, stored } = await clash()
    expect((await stored())?.title).toBe('theirs')
    expect(editor().clash).toMatchObject({ theirs: { title: 'theirs' }, yours: { title: 'mine' } })
    expect(editor().form?.title).toBe('mine')
  })

  it('Use the latest drops yours and shows theirs', async () => {
    const { editor, stored } = await clash()
    act(() => editor().useLatest())
    expect(editor()).toMatchObject({ form: null, clash: null, event: { title: 'theirs' } })
    expect((await stored())?.title).toBe('theirs')
  })

  it('Keep mine saves yours over the version you were shown, and Undo gives theirs back', async () => {
    const { editor, stored } = await clash()
    await act(() => editor().keepMine())
    expect(editor()).toMatchObject({ form: null, clash: null, event: { title: 'mine' } })
    expect((await stored())?.title).toBe('mine')

    const { action } = toast.mock.lastCall?.[1] as { action: { onClick: () => void } }
    await act(async () => action.onClick())
    expect((await stored())?.title).toBe('theirs')
  })

  it('Enter in the form does not quietly choose', async () => {
    const { editor, stored } = await clash()
    await act(() => editor().submit())
    expect((await stored())?.title).toBe('theirs')
  })
})

describe('when the other person deleted it', () => {
  const gone = async () => {
    const set = setUp()
    act(() => set.editor().start())
    set.type('late dinner')
    await set.other.remove()
    await act(() => set.editor().submit())
    return set
  }

  it('keeps the form and says so', async () => {
    const { editor, stored } = await gone()
    expect(await stored()).toBeUndefined()
    expect(editor()).toMatchObject({ isGone: true, form: { title: 'late dinner' } })
  })

  it('Add it again brings the same event back, with what was typed', async () => {
    const { editor, stored } = await gone()
    await act(() => editor().addAgain())
    expect(await stored()).toMatchObject({ id: dinner.id, title: 'late dinner' })
    expect(editor()).toMatchObject({ isGone: false, form: null, event: { title: 'late dinner' } })
    expect(toast).toHaveBeenCalledWith('Added late dinner again')
  })

  it('shows a clash when it was also changed before it was deleted', async () => {
    const set = setUp()
    act(() => set.editor().start())
    set.type('mine')
    await set.other.rename('theirs')
    await set.other.remove()
    await act(() => set.editor().submit())
    await act(() => set.editor().addAgain())
    expect(set.editor().clash).toMatchObject({ theirs: { title: 'theirs' } })
  })
})
