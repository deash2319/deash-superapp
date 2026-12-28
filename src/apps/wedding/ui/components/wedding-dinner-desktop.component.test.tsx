import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingDinnerScreen } from '../screens/wedding-dinner.screen'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.mocked(toast).mockClear())
afterEach(() => vi.unstubAllGlobals())

const renderDesktop = async () => {
  const window = stubDesktopWindow()
  render(
    <WeddingStore start="sample">
      <WeddingDinnerScreen />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Dinner plan' })
  return window
}

const tabs = () => screen.getByRole('group', { name: 'Show' })
const meter = () => screen.getByRole('region', { name: 'Dinner headcount' })
const side = () => screen.getByRole('complementary', { name: 'Headcount and details' })
const switchFor = (name: string) => screen.getByRole('group', { name: `Dinner plan for ${name}` })

it('headcount, waitlist and people are all on screen', async () => {
  await renderDesktop()

  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(within(side()).getByRole('region', { name: 'Dinner headcount' })).toHaveTextContent(
    '16of 40 at dinner',
  )
  expect(within(side()).getByRole('region', { name: 'Waitlist' })).toHaveTextContent('Waitlist · 3')
  expect(screen.getAllByRole('table')).toHaveLength(4)
  expect(screen.getAllByRole('checkbox', { name: /^Select / })).toHaveLength(22)
  // No Select button: the tick boxes always show.
  expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
  expect(tabs()).toHaveTextContent('All 22Dinner 17Waitlist 3Church 2')
})

it('ticking people shows the bulk bar and moves them', async () => {
  await renderDesktop()
  expect(
    screen.queryByRole('region', { name: 'Change the people selected' }),
  ).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Hannah' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Grace' }))
  const bar = screen.getByRole('region', { name: 'Change the people selected' })
  expect(bar).toHaveTextContent('2 selected · Move to')
  fireEvent.click(within(bar).getByRole('button', { name: 'Church' }))

  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Moved 2 people to Church only'))
  expect(tabs()).toHaveTextContent('Waitlist 1Church 4')
  expect(
    screen.queryByRole('region', { name: 'Change the people selected' }),
  ).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Kai' }))
  fireEvent.click(screen.getByRole('button', { name: 'Select all 22 shown' }))
  expect(screen.getByRole('region', { name: 'Change the people selected' })).toHaveTextContent(
    '22 selected',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Select none' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Kai' }))
  fireEvent.change(screen.getByLabelText('Add to a group'), { target: { value: 'category-4' } })
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Added 1 to Work'))
})

it('picking a name opens them on the right and keeps the filters', async () => {
  await renderDesktop()
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Group' })).getByRole('button', { name: 'Work 4' }),
  )
  const row = screen.getAllByRole('button', { name: /^[A-Z]/, expanded: false })[0]!
  const name = row.textContent ?? ''
  fireEvent.click(row)

  const panel = within(side()).getByRole('region', { name })
  expect(within(panel).getByRole('heading', { level: 2, name })).toHaveFocus()
  expect(within(side()).queryByRole('region', { name: 'Waitlist' })).not.toBeInTheDocument()
  expect(
    within(screen.getByRole('group', { name: 'Group' })).getByRole('button', { name: 'Work 4' }),
  ).toHaveAttribute('aria-pressed', 'true')

  fireEvent.click(within(panel).getByRole('button', { name: 'Close' }))
  expect(within(side()).getByRole('region', { name: 'Waitlist' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name })).toHaveFocus()
})

it('a move shows at once in the row and the headcount', async () => {
  await renderDesktop()
  fireEvent.click(within(switchFor('Kai')).getByRole('button', { name: 'Waitlist' }))

  expect(within(switchFor('Kai')).getByRole('button', { name: 'Waitlist' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await vi.waitFor(() => expect(tabs()).toHaveTextContent('Dinner 16Waitlist 4'))
  expect(meter()).toHaveTextContent('15of 40')
})

it('same-name flag and Same person work', async () => {
  await renderDesktop()
  fireEvent.click(screen.getByRole('button', { name: '+ Add people' }))
  const form = within(side()).getByRole('form', { name: 'Add people' })
  fireEvent.change(within(form).getByLabelText('Names'), { target: { value: 'Jun' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add 1 person' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Added Jun'))

  fireEvent.click(screen.getByRole('button', { name: 'Same name 2' }))
  expect(screen.getAllByText('Same name as someone else')).toHaveLength(2)
  fireEvent.click(screen.getAllByRole('button', { name: 'Jun' })[0]!)
  const sameName = within(side()).getByRole('region', { name: 'Same name' })
  fireEvent.click(within(sameName).getByRole('button', { name: 'Same person' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Kept one Jun'))
  expect(screen.queryByRole('button', { name: /Same name/ })).not.toBeInTheDocument()
})

it('resizing to a phone keeps the filter', async () => {
  const window = await renderDesktop()
  fireEvent.click(within(tabs()).getByRole('button', { name: 'Waitlist 3' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Hannah' }))

  act(() => window.resize(false))

  expect(screen.getByRole('main')).not.toHaveAttribute('data-desktop')
  expect(within(tabs()).getByRole('button', { name: 'Waitlist 3' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // The phone opens in select mode, with the same three people and Hannah still ticked.
  expect(screen.getAllByRole('checkbox', { name: /^Select / })).toHaveLength(3)
  expect(screen.getByRole('checkbox', { name: 'Select Hannah' })).toBeChecked()
})
