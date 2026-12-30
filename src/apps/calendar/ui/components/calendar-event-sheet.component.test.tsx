import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { draftOf } from '../../domain/calendar-event.entity'
import { createCalendarMocks, createMockCalendarContainer } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarEventEditor } from '../hooks/use-calendar-event-editor.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { toast, Toaster } from '@/lib/ui/toast'
import { CalendarListScreen } from '../screens/calendar-list.screen'
import { CalendarEventSheet } from './calendar-event-sheet.component'
import { CalendarStore } from './calendar-store.component'

const now = new Date(2026, 7, 10, 12)

const renderList = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarListScreen />
      <Toaster />
    </CalendarTestStore>,
  )

/** The sheet with its editor, as a screen's `useCalendarPanel` gives it. */
const EventSheet = (options: Parameters<typeof useCalendarEventEditor>[0]) => (
  <CalendarEventSheet editor={useCalendarEventEditor(options)} />
)

/** The Undo button on the message that says this. */
const undoButton = async (message: string) => {
  const shown = (await screen.findByText(message)).closest('li')
  if (!shown) throw new Error('That is not in a toast')
  return within(shown).getByRole('button', { name: 'Undo', hidden: true })
}

afterEach(() => {
  toast.dismiss()
})

describe('CalendarEventSheet', () => {
  it('shows an event and saves an edit', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    const sheet = await screen.findByRole('dialog', { name: 'dinner date' })
    expect(within(sheet).getByText('Burnt Ends')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Edit' }))
    const title = within(screen.getByRole('dialog')).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'anniversary dinner')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('dialog', { name: 'anniversary dinner' })).toBeInTheDocument()
  })

  it('saves a night that ends after midnight', async () => {
    renderList()
    fireEvent.click(screen.getByRole('button', { name: /^dinner date,/ }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }))
    const sheet = within(screen.getByRole('dialog'))
    const type = (label: string, value: string) =>
      fireEvent.change(sheet.getByLabelText(label), { target: { value } })
    if (!sheet.queryByLabelText('Ends at')) fireEvent.click(sheet.getByLabelText(/Ends at a set/))
    type('Starts at', '22:00')
    type('Ends at', '23:30')
    expect(sheet.queryByText('Ends the next day.')).not.toBeInTheDocument()
    type('Ends at', '01:00')
    expect(sheet.getByText('Ends the next day.')).toBeInTheDocument()
    fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
    expect(await within(screen.getByRole('dialog')).findByText(/10pm–1am/)).toBeInTheDocument()

    // Opened again, the end is still the next day.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByText('Ends the next day.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await within(screen.getByRole('dialog')).findByText(/10pm–1am/)).toBeInTheDocument()
  })

  it('refuses a link that is not a web address', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }),
    )
    await user.type(within(screen.getByRole('dialog')).getByLabelText('Link'), 'burntends.com.sg')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Links start with http:// or https://.')
  })

  it('deletes one repeat and keeps the rest of the series', async () => {
    const user = userEvent.setup()
    renderList()
    const nextMonday = screen.getByRole('region', { name: 'Monday, Aug 24' })
    await user.click(within(nextMonday).getByRole('button', { name: /^gym,/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete this one' }),
    )
    expect(screen.queryByRole('region', { name: 'Monday, Aug 24' })).not.toBeInTheDocument()
    expect(screen.getAllByText('gym').length).toBeGreaterThan(0)
  })

  it('offers Undo after an edit, and Undo works while the sheet is still open', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }),
    )
    const title = within(screen.getByRole('dialog')).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'anniversary dinner')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await user.click(await undoButton('Saved anniversary dinner'))
    expect(screen.getByRole('dialog', { name: 'dinner date' })).toBeInTheDocument()
  })

  it('puts one deleted repeat back on Undo', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(
      within(screen.getByRole('region', { name: 'Monday, Aug 24' })).getByRole('button', {
        name: /^gym,/,
      }),
    )
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete this one' }),
    )
    await user.click(await undoButton('Removed gym on Aug 24'))
    expect(screen.getByRole('region', { name: 'Monday, Aug 24' })).toHaveTextContent('gym')
  })

  it('stops offering one day once an edit has moved the series off it', async () => {
    const data = createCalendarMocks(now)
    const gym = data.events.find((event) => event.id === 'mock-gym')
    if (!gym) throw new Error('The sample calendar has no gym')
    render(
      <CalendarTestStore data={data} now={now}>
        <EventSheet
          opened={{ event: gym, day: new Date(2026, 7, 24) }}
          onClose={() => undefined}
          onReopen={() => undefined}
        />
      </CalendarTestStore>,
    )
    expect(screen.getByText('Monday, Aug 24, 7am–8am')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2026-08-04' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Tuesday, Aug 4, 7am–8am')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete this one' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete whole series' })).toBeInTheDocument()
  })
})

describe('CalendarEventSheet on an all-day repeat', () => {
  const first = new Date(2026, 6, 6)

  const Skipped = () => {
    const { data } = useCalendarStore()
    return <output aria-label="skipped">{data.events[0]?.skippedDates.join(',')}</output>
  }

  it.each([
    ['weekly', new Date(2026, 7, 24), 'Monday, Aug 24, all day', '2026-08-24'],
    ['monthly', new Date(2026, 8, 6), 'Sunday, Sep 6, all day', '2026-09-06'],
    ['yearly', new Date(2027, 6, 6), 'Tuesday, Jul 6, all day', '2027-07-06'],
  ] as const)('shows and deletes the day tapped (%s)', async (recurrence, day, when, key) => {
    const user = userEvent.setup()
    const mocks = createCalendarMocks(now)
    const [some] = mocks.events
    if (!some) throw new Error('The sample calendar is empty')
    const event = { ...some, isAllDay: true, startsAt: first, endsAt: first, recurrence }
    render(
      <CalendarTestStore data={{ ...mocks, events: [event] }} now={now}>
        <Skipped />
        <EventSheet opened={{ event, day }} onClose={() => undefined} onReopen={() => undefined} />
      </CalendarTestStore>,
    )
    const sheet = within(screen.getByRole('dialog'))
    expect(sheet.getByText(when)).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Delete this one' }))
    expect(screen.getByLabelText('skipped')).toHaveTextContent(new RegExp(`^${key}$`))
  })
})

describe('CalendarEventSheet on a night that runs into the morning', () => {
  const data = createCalendarMocks(now)
  const gym = data.events.find((event) => event.id === 'mock-gym')
  if (!gym) throw new Error('The sample calendar has no gym')
  // Sundays 10pm to Mondays 10am, moved there from Mondays.
  const night = {
    ...gym,
    startsAt: new Date(2026, 7, 9, 22),
    endsAt: new Date(2026, 7, 10, 10),
  }

  it.each([
    ['the evening it starts', new Date(2026, 7, 16), 1],
    ['the morning after, where no repeat starts', new Date(2026, 7, 17), 0],
  ] as const)('offers "Delete this one" by %s', (_, day, count) => {
    render(
      <CalendarTestStore data={{ ...data, events: [night] }} now={now}>
        <EventSheet
          opened={{ event: night, day }}
          onClose={() => undefined}
          onReopen={() => undefined}
        />
      </CalendarTestStore>,
    )
    expect(screen.queryAllByRole('button', { name: 'Delete this one' })).toHaveLength(count)
  })
})

describe('CalendarEventSheet with something typed', () => {
  const openForm = async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    return user
  }
  const question = () => screen.queryByRole('alertdialog', { name: 'Unsaved changes' })

  it.each([
    ['✕', (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape', (user: UserEvent) => user.keyboard('{Escape}')],
    ['Cancel', (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
  ])('asks before %s drops it', async (_, leave) => {
    const user = await openForm()
    await user.type(screen.getByLabelText('Title'), '!')
    await leave(user)
    expect(question()).toHaveTextContent('You have unsaved changes to dinner date.')
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(question()).not.toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('dinner date!')
  })

  it('asks on a tap outside, and Discard closes', async () => {
    const user = await openForm()
    await user.type(screen.getByLabelText('Title'), '!')
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes without a question when nothing was typed', async () => {
    const user = await openForm()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('CalendarEventSheet when the other phone got there first', () => {
  const openForm = async () => {
    const backend = createMockCalendarContainer('sample', now)
    const loaded = await backend.load()
    if (!loaded.ok) throw new Error('The sample calendar did not load')
    const dinner = loaded.value.events.find((event) => event.id === 'mock-dinner')
    if (!dinner) throw new Error('The sample calendar has no dinner')
    render(
      <CalendarStore live={backend} initial={loaded.value}>
        <EventSheet
          opened={{ event: dinner, day: dinner.startsAt }}
          onClose={() => undefined}
          onReopen={() => undefined}
        />
      </CalendarStore>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'mine' } })
    return { backend, dinner }
  }

  it('lists the difference in place of Save, and keeps the form', async () => {
    const { backend, dinner } = await openForm()
    const was = draftOf(dinner)
    await backend.saveEvent({ id: dinner.id, draft: { ...was, title: 'theirs' }, was })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const clash = await screen.findByRole('group', { name: 'This changed since you opened it' })
    expect(clash).toHaveTextContent('Theirs: theirsYours: mine')
    expect(screen.getByLabelText('Title')).toHaveValue('mine')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }))
    expect(await screen.findByRole('dialog', { name: 'mine' })).toBeInTheDocument()
  })

  it('says when the event was deleted, and can add it again', async () => {
    const { backend, dinner } = await openForm()
    await backend.deleteEvents([dinner.id])
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add it again' }))
    expect(await screen.findByRole('dialog', { name: 'mine' })).toBeInTheDocument()
  })
})
