import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { MealEstimate } from '../../domain/macros-meal-estimate.entity'
import { estimateMealAction } from '../../server/macros.actions'
import { createMockMacrosContainer } from '../../server/macros.container'
import { MacrosStore } from '../components/macros-store.component'
import { MacrosTodayScreen } from './macros-today.screen'

/** The Undo button sonner would show, from the options a toast was called with. */
const undoAction = (options: unknown) => (options as { action: { onClick: () => void } }).action

vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const estimate: MealEstimate = {
  isFood: true,
  name: 'Laksa',
  items: [
    { name: 'Noodles', calories: 300 },
    { name: 'Coconut gravy', calories: 290 },
  ],
  nutrition: { calories: 600, proteinG: 22, carbsG: 60, fatG: 30 },
  caloriesLow: 500,
  caloriesHigh: 700,
  confidence: 'medium',
  checkTip: 'Did you drink all the gravy?',
  foodBox: null,
}

beforeAll(() => {
  // Evening, so the whole sample day (breakfast, lunch and bubble tea) has happened.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const renderToday = () =>
  render(
    <MacrosStore start="sample">
      <MacrosTodayScreen />
    </MacrosStore>,
  )

const openLogSheet = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Snap a meal' }))
  return screen.findByRole('dialog', { name: 'Log food' })
}

it("shows the day's total and what is left, as in the design", async () => {
  renderToday()
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('1,430 kcal')
  expect(screen.getByText('Today · about 770 left of 2,200')).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute(
    'aria-valuenow',
    '43',
  )
})

it('counts exercise from Gym into the calorie bar and what is left', async () => {
  const overview = await createMockMacrosContainer('sample', new Date()).getOverview('2026-11-01')
  const burns = [{ id: 'w1', appSlug: 'fitness', burnedAt: new Date(2026, 11, 12, 7), kcal: 300 }]
  render(
    <MacrosStore start="database" initial={{ ...overview, burns }}>
      <MacrosTodayScreen />
    </MacrosStore>,
  )
  expect(await screen.findByText('Today · about 1,070 left of 2,200')).toBeInTheDocument()
  expect(
    screen.getByText('1,430 eaten · 300 burnt at the gym · 1,130 of 2,200'),
  ).toBeInTheDocument()
  expect(screen.getByRole('meter', { name: 'Calories after exercise' })).toHaveAttribute(
    'aria-valuenow',
    '1130',
  )
})

it('groups foods by meal', async () => {
  renderToday()
  const lunch = await screen.findByRole('region', { name: 'Lunch' })
  expect(within(lunch).getByText('Chicken rice')).toBeInTheDocument()
  expect(within(lunch).getAllByText('AI estimate')[0]).toBeInTheDocument()
})

it('logs a food typed in by hand', async () => {
  renderToday()
  const sheet = await openLogSheet()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Enter by hand' }))
  fireEvent.change(within(sheet).getByLabelText('Food'), { target: { value: 'Apple' } })
  fireEvent.change(within(sheet).getByLabelText(/Calories/), { target: { value: '95' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Snack' }))
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Apple')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('1,525 kcal')
  expect(toast).toHaveBeenCalledWith('Logged Apple')
})

it('counts a described meal with AI, takes off what was left and saves it', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: estimate })
  renderToday()
  const sheet = await openLogSheet()
  fireEvent.change(within(sheet).getByLabelText('What did you eat?'), {
    target: { value: 'laksa' },
  })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Count with AI' }))

  expect(await within(sheet).findByText('Laksa · about 600 kcal')).toBeInTheDocument()
  expect(within(sheet).getByText(/Likely 500 to 700/)).toBeInTheDocument()
  expect(estimateMealAction).toHaveBeenCalledWith({ text: 'laksa', photo: null })

  // The name typed stays when the slider refills the numbers.
  fireEvent.change(within(sheet).getByLabelText('Food'), { target: { value: 'Laksa, no cockles' } })
  const slider = within(sheet).getByRole('slider', { name: 'How much did you eat?' })
  expect(slider).toHaveValue('100')
  fireEvent.change(slider, { target: { value: '50' } })
  expect(within(sheet).getByText('Laksa · about 300 kcal')).toBeInTheDocument()
  expect(within(sheet).getByText(/for the 50% you ate/)).toBeInTheDocument()
  expect(within(sheet).getByLabelText(/Calories/)).toHaveValue(300)
  expect(within(sheet).getByLabelText('Food')).toHaveValue('Laksa, no cockles')

  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('AI estimate · ate about 50%')).toBeInTheDocument()
})

it('says why the AI could not count, and keeps the sheet open', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: false, error: 'ai-busy' })
  renderToday()
  const sheet = await openLogSheet()
  fireEvent.change(within(sheet).getByLabelText('What did you eat?'), { target: { value: 'x' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Count with AI' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'The AI is busy right now. Try again in a minute, or enter it by hand.',
    ),
  )
  expect(within(sheet).getByRole('button', { name: 'Enter by hand' })).toBeInTheDocument()
})

it('re-adds a recent food in one tap', async () => {
  renderToday()
  const sheet = await openLogSheet()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Nasi lemak · 780' }))
  expect(within(sheet).getByLabelText('Food')).toHaveValue('Nasi lemak')
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Nasi lemak')).toBeInTheDocument()
})

it('edits a food, deletes it and brings it back with Undo', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: /Bubble tea/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Edit food' })
  fireEvent.change(within(sheet).getByLabelText(/Calories/), { target: { value: '300' } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('1,250 kcal')

  fireEvent.click(await screen.findByRole('button', { name: /Bubble tea/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await vi.waitFor(() => expect(screen.queryByText('Bubble tea')).not.toBeInTheDocument())

  const undo = vi.mocked(toast).mock.calls.find(([message]) => message === 'Deleted Bubble tea')
  undoAction(undo?.[1]).onClick()
  expect(await screen.findByText('Bubble tea')).toBeInTheDocument()
})

it('moves back a day, and not past today', async () => {
  renderToday()
  expect(await screen.findByRole('button', { name: 'Next day' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  expect(await screen.findByText(/^Yesterday ·/)).toBeInTheDocument()
  expect(screen.queryByText('Bubble tea')).not.toBeInTheDocument()
})

it('suggests setting targets while the starting ones are in use', async () => {
  renderToday()
  expect(await screen.findByRole('link', { name: 'Set your own' })).toHaveAttribute(
    'href',
    '/macros/settings',
  )
})

it('opens on the day in the address, keeps the address in step, and goes back to today', async () => {
  const replace = vi.spyOn(window.history, 'replaceState')
  render(
    <MacrosStore start="sample">
      <MacrosTodayScreen day="2026-12-10" />
    </MacrosStore>,
  )
  expect(await screen.findByText(/^Thu, 10 Dec · /)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  expect(replace).toHaveBeenLastCalledWith(null, '', '/macros?day=2026-12-11')
  fireEvent.click(screen.getByRole('button', { name: 'Back to today' }))
  expect(screen.getByText(/^Today · /)).toBeInTheDocument()
  expect(replace).toHaveBeenLastCalledWith(null, '', '/macros')
  expect(screen.queryByRole('button', { name: 'Back to today' })).not.toBeInTheDocument()
})

it('opens on today for a day it cannot show', async () => {
  render(
    <MacrosStore start="sample">
      <MacrosTodayScreen day="2027-01-01" />
    </MacrosStore>,
  )
  expect(await screen.findByText(/^Today · /)).toBeInTheDocument()
})

it('moves on to the sheet for several meals when several photos are picked', async () => {
  renderToday()
  const sheet = await openLogSheet()
  const files = [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')]
  fireEvent.change(within(sheet).getByLabelText('Meal photo'), { target: { files } })
  expect(await screen.findByRole('dialog', { name: 'Check your meals' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog', { name: 'Log food' })).not.toBeInTheDocument()
})

it('marks a meal skipped, with Undo, and logs no food for it', async () => {
  renderToday()
  // The sample day has breakfast, lunch and a snack.
  const dinner = within(await screen.findByRole('region', { name: 'Dinner' }))
  fireEvent.click(dinner.getByRole('button', { name: 'Mark skipped: dinner' }))
  expect(await dinner.findByText('Skipped')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('1,430 kcal')
  fireEvent.click(screen.getByRole('button', { name: 'Snap a meal' }))
  const sheet = within(await screen.findByRole('dialog', { name: 'Log food' }))
  expect(sheet.queryByText(/skipped/i)).not.toBeInTheDocument()
  fireEvent.click(sheet.getByRole('button', { name: 'Close' }))
  fireEvent.click(dinner.getByRole('button', { name: 'Undo: dinner skipped' }))
  expect(await dinner.findByRole('button', { name: 'Mark skipped: dinner' })).toBeInTheDocument()
})

it('offers no skip for a snack, nor for a meal with food', async () => {
  render(
    <MacrosStore start="empty">
      <MacrosTodayScreen />
    </MacrosStore>,
  )
  const names = (await screen.findAllByRole('button', { name: /^Mark skipped/ })).map(
    (button) => button.getAttribute('aria-label') ?? button.textContent,
  )
  expect(names).toEqual(['Mark skipped: breakfast', 'Mark skipped: lunch', 'Mark skipped: dinner'])
})

it('leaves a finished day out, with Undo, but not today', async () => {
  renderToday()
  await screen.findByRole('heading', { level: 1 })
  expect(screen.queryByRole('button', { name: 'Leave this day out' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  fireEvent.click(screen.getByRole('button', { name: 'Leave this day out' }))
  expect(await screen.findByText('You left this day out.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await screen.findByRole('button', { name: 'Leave this day out' })).toBeInTheDocument()
})
