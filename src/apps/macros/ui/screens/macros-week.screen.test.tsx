import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { MacrosStore } from '../components/macros-store.component'
import { MacrosStoreContext } from '../hooks/use-macros-store.hook'
import { createMockMacrosContainer } from '../../server/macros.container'
import { MacrosWeekScreen } from './macros-week.screen'

vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())

const renderWeek = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <MacrosStore start={start}>
      <MacrosWeekScreen />
    </MacrosStore>,
  )

it('shows each day of the week ending today', async () => {
  renderWeek()
  expect(
    await screen.findByRole('link', { name: 'Sat: 1,430 kcal. Open the day' }),
  ).toBeInTheDocument()
  // The sample leaves three days ago empty, as real logs have gaps.
  expect(
    screen.getByRole('link', { name: 'Wed: nothing logged. Open the day' }),
  ).toBeInTheDocument()
  expect(screen.getByText('6 of 7')).toBeInTheDocument()
})

it('moves back a week, and not past today', async () => {
  renderWeek()
  expect(await screen.findByRole('button', { name: 'Next week' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Previous week' }))
  expect(await screen.findByLabelText(/^Sat: /)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled()
})

it('links each day to that day on Today, and today to Today itself', async () => {
  renderWeek()
  const wednesday = await screen.findByRole('link', { name: /^Wed: / })
  expect(wednesday.getAttribute('href')).toMatch(/^\/macros\?day=\d{4}-\d{2}-\d{2}$/)
  const links = screen.getAllByRole('link', { name: /Open the day$/ })
  expect(links.at(-1)).toHaveAttribute('href', '/macros')
})

it('says when nothing was logged', async () => {
  renderWeek('empty')
  expect(await screen.findByText('Nothing logged this week.')).toBeInTheDocument()
})

it('shows a day left out as such, and keeps it off the averages', async () => {
  const overview = await createMockMacrosContainer('sample', new Date()).getOverview('2026-11-01')
  const day = '2026-12-11'
  render(
    <MacrosStoreContext
      value={{
        data: { ...overview, marks: [{ personId: 'mock', day, said: 'out', meal: null }] },
        run: vi.fn(),
        restart: null,
      }}
    >
      <MacrosWeekScreen />
    </MacrosStoreContext>,
  )
  expect(
    screen.getByRole('link', { name: /^Fri: [\d,]+ kcal, left out\. Open the day$/ }),
  ).toBeInTheDocument()
  expect(screen.getByText('6 of 7')).toBeInTheDocument()
  expect(screen.getByText(/of 5 days/)).toBeInTheDocument()
})
