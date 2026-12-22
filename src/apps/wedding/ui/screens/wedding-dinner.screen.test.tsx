import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { WeddingStore } from '../components/wedding-store.component'
import { movedText, WeddingDinnerScreen } from './wedding-dinner.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.mocked(toast).mockClear())

const renderDinner = async () => {
  render(
    <WeddingStore start="sample">
      <WeddingDinnerScreen />
    </WeddingStore>,
  )
  return screen.findByRole('heading', { level: 1, name: 'Dinner plan' })
}

const tabs = () => screen.getByRole('group', { name: 'Show' })
const meter = () => screen.getByRole('region', { name: 'Dinner headcount' })
/** The list's group headings, leaving out the waitlist card's. */
const groupHeadings = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent)
    .filter((text) => !text?.startsWith('Waitlist'))
const switchFor = (name: string) => screen.getByRole('group', { name: `Dinner plan for ${name}` })

it('words a move', () => {
  expect(movedText(['Ana'], 'in')).toBe('Moved Ana to Dinner')
  expect(movedText(['Ana', 'Ben'], 'out')).toBe('Moved 2 people to Church only')
})

it('shows the headcount against the limit and everyone by group', async () => {
  await renderDinner()
  expect(meter()).toHaveTextContent('16of 40 at dinner')
  expect(meter()).toHaveTextContent('24 seats left')
  expect(tabs()).toHaveTextContent('All 22Dinner 17Waitlist 3Church 2')
  expect(groupHeadings()).toEqual(['Family', 'Church friends', 'Uni', 'Work'])
  expect(screen.getByRole('region', { name: 'Church friends' })).toHaveTextContent(
    '3 waitlist · 1 church only',
  )
  expect(screen.getByRole('link', { name: 'Guest list' })).toHaveAttribute(
    'href',
    '/wedding/guests',
  )
})

it('moves a person with one tap, before the save comes back', async () => {
  await renderDinner()
  fireEvent.click(within(switchFor('Kai')).getByRole('button', { name: 'Waitlist' }))
  expect(within(switchFor('Kai')).getByRole('button', { name: 'Waitlist' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await vi.waitFor(() => expect(tabs()).toHaveTextContent('Dinner 16Waitlist 4'))
  expect(meter()).toHaveTextContent('15of 40')
  expect(toast).not.toHaveBeenCalled()
})

it('narrows the list by plan, side, group and name', async () => {
  await renderDinner()
  fireEvent.click(within(tabs()).getByRole('button', { name: 'Waitlist 3' }))
  expect(screen.getAllByRole('group', { name: /^Dinner plan for/ })).toHaveLength(3)
  fireEvent.click(within(tabs()).getByRole('button', { name: 'All 22' }))
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Group' })).getByRole('button', { name: 'Work 4' }),
  )
  expect(groupHeadings()).toEqual(['Work'])
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Whose list' })).getByRole('button', {
      name: "Ash's",
    }),
  )
  expect(screen.getByText('Nobody matches.')).toBeInTheDocument()
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Whose list' })).getByRole('button', {
      name: 'Both lists',
    }),
  )
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Group' })).getByRole('button', {
      name: 'All groups',
    }),
  )
  fireEvent.change(screen.getByRole('searchbox', { name: 'Find someone' }), {
    target: { value: 'rivera' },
  })
  expect(screen.getAllByRole('group', { name: /^Dinner plan for/ })).toHaveLength(3)
})

it('moves a whole group at once', async () => {
  await renderDinner()
  const church = screen.getByRole('region', { name: 'Church friends' })
  fireEvent.click(within(church).getByRole('button', { name: 'Move all 4' }))
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Move everyone shown in Church friends' })).getByRole(
      'button',
      { name: 'Dinner' },
    ),
  )
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Moved 4 people to Dinner'))
  expect(tabs()).toHaveTextContent('Dinner 21Waitlist 0Church 1')
})

it('selects people and moves, lists and groups them together', async () => {
  await renderDinner()
  fireEvent.click(screen.getByRole('button', { name: 'Select' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Hannah' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Grace' }))
  const bar = screen.getByRole('region', { name: 'Change the people selected' })
  expect(bar).toHaveTextContent('Move 2 to')
  fireEvent.click(within(bar).getByRole('button', { name: 'Church' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Moved 2 people to Church only'))
  expect(tabs()).toHaveTextContent('Waitlist 1Church 4')
  expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'false')

  fireEvent.click(screen.getByRole('button', { name: 'Select' }))
  fireEvent.click(screen.getByRole('button', { name: 'Select all 22 shown' }))
  expect(screen.getByText('22 selected')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Select none' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Kai' }))
  fireEvent.change(screen.getByLabelText('Put on a list'), { target: { value: 'ash' } })
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith("1 on Ash's list"))
  fireEvent.click(screen.getByRole('button', { name: 'Select' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Kai' }))
  fireEvent.change(screen.getByLabelText('Add to a group'), { target: { value: 'category-4' } })
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Added 1 to Work'))
})

it('adds pasted names, flags a shared name and keeps one when it is the same person', async () => {
  await renderDinner()
  fireEvent.click(screen.getByRole('button', { name: '+ Add people' }))
  const form = screen.getByRole('form', { name: 'Add people' })
  fireEvent.change(within(form).getByLabelText('Names'), { target: { value: '1. Jun\n2. Zoey' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Ash' }))
  fireEvent.click(within(form).getByRole('button', { name: 'Waitlist' }))
  fireEvent.click(within(form).getByRole('button', { name: 'Add 2 people' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Added 2 people'))
  expect(screen.queryByRole('form', { name: 'Add people' })).not.toBeInTheDocument()
  expect(tabs()).toHaveTextContent('All 24')
  expect(screen.getByRole('region', { name: 'No group' })).toHaveTextContent('Zoey')

  fireEvent.click(screen.getByRole('button', { name: 'Same name 2' }))
  const flagged = screen.getAllByRole('button', { name: /^Jun/ })
  expect(flagged).toHaveLength(2)
  fireEvent.click(flagged[0]!)
  const sameName = screen.getByRole('region', { name: 'Same name' })
  expect(sameName).toHaveTextContent("Jun · Ash's list")
  fireEvent.click(within(sameName).getByRole('button', { name: 'Same person' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Kept one Jun'))
  expect(tabs()).toHaveTextContent('All 23')
  expect(screen.queryByRole('button', { name: /Same name/ })).not.toBeInTheDocument()
})

it('sets the dinner limit from the meter', async () => {
  await renderDinner()
  fireEvent.click(within(meter()).getByRole('button', { name: 'Change limit' }))
  fireEvent.change(screen.getByLabelText('How many people the dinner takes'), {
    target: { value: '12' },
  })
  fireEvent.click(within(meter()).getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Dinner limit saved'))
  expect(meter()).toHaveTextContent('4 over the limit')
})

it('invites the next person from the waitlist with one tap, and closes it after asking', async () => {
  await renderDinner()
  const waitlist = within(screen.getByRole('region', { name: 'Waitlist' }))
  expect(waitlist.getByRole('heading')).toHaveTextContent('Waitlist · 3')
  expect(waitlist.getByText('24 seats free')).toBeInTheDocument()
  expect(waitlist.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringContaining('Hannah'),
    expect.stringContaining('Grace'),
    expect.stringContaining('Joel'),
  ])
  fireEvent.click(waitlist.getByRole('button', { name: 'Move Grace up' }))
  await vi.waitFor(() => expect(waitlist.getAllByRole('listitem')[0]).toHaveTextContent('Grace'))
  fireEvent.click(waitlist.getByRole('button', { name: 'Invite Grace' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Invited Grace to dinner'))
  expect(within(switchFor('Grace')).getByRole('button', { name: 'Dinner' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(waitlist.getByRole('heading')).toHaveTextContent('Waitlist · 2')
  fireEvent.click(waitlist.getByRole('button', { name: 'Close the waitlist' }))
  fireEvent.click(waitlist.getByRole('button', { name: 'Make church only' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Waitlist closed'))
  expect(screen.queryByRole('region', { name: 'Waitlist' })).not.toBeInTheDocument()
})
