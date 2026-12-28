import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, formatDay, toDateKey } from '../../domain/aligner-day.entity'
import type { OutBreak } from '../../domain/aligner-out-break.entity'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerTodayScreen } from './aligner-today.screen'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

// The server actions stand in for the database in the tests that start from saved data.
const actions = vi.hoisted(() => ({ toggleAligners: vi.fn() }))
vi.mock('../../server/aligner.actions', () => actions)

const renderToday = () =>
  render(
    <AlignerStore start="sample">
      <AlignerTodayScreen />
    </AlignerStore>,
  )

it('takes the aligners out and puts them back in', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: 'Take aligners out' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Out for 0h 00m')

  fireEvent.click(screen.getByRole('button', { name: 'Put aligners back in' }))
  expect(await screen.findByRole('button', { name: 'Take aligners out' })).toBeInTheDocument()
})

it('shows the tray in use', async () => {
  renderToday()
  expect(await screen.findByText('Tray 10 of 23')).toBeInTheDocument()
})

it('shows under the date the tray worn on that day, not the tray in use', async () => {
  renderToday()
  // The sample is on tray 10, started three days ago; tray 9 was in before that.
  expect(await screen.findByText(/· Tray 10$/)).toBeInTheDocument()
  for (let day = 0; day < 4; day += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  }
  expect(await screen.findByText(/· Tray 9$/)).toBeInTheDocument()
})

it('only offers the toggle on today', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: 'Previous day' }))
  expect(screen.queryByRole('button', { name: 'Take aligners out' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add missed time out' })).toBeInTheDocument()
})

it('cannot go past today', async () => {
  renderToday()
  expect(await screen.findByRole('button', { name: 'Next day' })).toBeDisabled()
})

it('reminds the wearer to take this week’s photos', async () => {
  renderToday()
  expect(
    await screen.findByRole('link', { name: 'Week 9 photos are still to take' }),
  ).toHaveAttribute('href', '/aligner/photos')
})

it('opens a new entry for a missed time out', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: 'Add missed time out' }))
  expect(await screen.findByRole('dialog', { name: 'Add past entry' })).toBeInTheDocument()
})

it('opens a past time out to correct it', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: 'Previous day' }))
  fireEvent.click(screen.getAllByRole('button', { name: /^Out/ })[0]!)
  expect(await screen.findByRole('dialog', { name: 'Edit time out' })).toBeInTheDocument()
})

it("shows someone else's day with nothing to change", async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <AlignerTodayScreen />
    </AlignerStore>,
  )
  expect(await screen.findByText('Tray 10 of 23')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Sessions' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Take aligners out' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add missed time out' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
  expect(screen.queryByText(/photos are still to take/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Out/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous day' })).toBeEnabled()
})

it('shows the time out left on today only', async () => {
  renderToday()
  const timeLeft = /of time out left today$|over today’s time out$/
  expect(await screen.findByText(timeLeft)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  expect(screen.queryByText(timeLeft)).not.toBeInTheDocument()
})

it('opens the day in the link', async () => {
  const twoDaysAgo = addDays(new Date(), -2)
  render(
    <AlignerStore start="sample">
      <AlignerTodayScreen day={toDateKey(twoDaysAgo)} />
    </AlignerStore>,
  )
  expect(await screen.findByRole('heading', { name: formatDay(twoDaysAgo) })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled()
})

it('opens today for a day that is not in the treatment', async () => {
  render(
    <AlignerStore start="sample">
      <AlignerTodayScreen day="2000-01-01" />
    </AlignerStore>,
  )
  expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument()
})

it('shows this week with a way to the month', async () => {
  renderToday()
  expect(await screen.findByRole('link', { name: /^This week.*Open the month$/ })).toHaveAttribute(
    'href',
    '/aligner/progress',
  )
})

it('moves the week strip to the week of the day on screen', async () => {
  renderToday()
  await screen.findByRole('link', { name: /^This week/ })
  for (let day = 0; day < 7; day += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  }
  expect(
    await screen.findByRole('link', { name: /^Week of .*Open the month$/ }),
  ).toBeInTheDocument()
})

it("shows this week on someone else's day too", async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <AlignerTodayScreen />
    </AlignerStore>,
  )
  expect(
    await screen.findByRole('link', { name: /^This week.*Open the month$/ }),
  ).toBeInTheDocument()
})

describe('asking when they went back in', () => {
  const HOUR_MS = 3_600_000

  /** Saved data with the aligners out since this many hours ago. */
  const renderWithOpenBreak = (hoursOut: number) => {
    const now = Date.now()
    const openBreak: OutBreak = {
      id: 'b1',
      treatmentId: 't1',
      startedAt: new Date(now - hoursOut * HOUR_MS),
      endedAt: null,
    }
    const treatment = {
      id: 't1',
      wearerId: 'u1',
      startedAt: new Date(now - 30 * 24 * HOUR_MS),
      trayStartedAt: new Date(now - 2 * 24 * HOUR_MS),
      totalTrays: 23,
      currentTray: 5,
      daysPerTray: 7,
      extraDays: 0,
      goalHours: 22,
    }
    const own = { treatment, breaks: [openBreak], trayChanges: [], checkins: [] }
    render(
      <AlignerStore start="live" initial={{ own, shared: null }}>
        <AlignerTodayScreen />
      </AlignerStore>,
    )
    return openBreak
  }

  const answerToggle = (isSaved: boolean) =>
    actions.toggleAligners.mockImplementation(async (now: Date) =>
      isSaved
        ? {
            ok: true,
            value: { id: 'b1', treatmentId: 't1', startedAt: new Date(0), endedAt: now },
          }
        : { ok: false, error: 'not-found' },
    )

  beforeEach(() => {
    actions.toggleAligners.mockReset()
    toast.mockClear()
    toast.error.mockClear()
  })

  it('asks after a break of more than 3 hours', async () => {
    answerToggle(true)
    renderWithOpenBreak(4)
    fireEvent.click(await screen.findByRole('button', { name: 'Put aligners back in' }))
    expect(
      await screen.findByRole('dialog', { name: 'When did you put them back in?' }),
    ).toHaveTextContent('They were out for 4h.')
    expect(actions.toggleAligners).toHaveBeenCalledTimes(1)
  })

  it('does not ask after a short break', async () => {
    answerToggle(true)
    renderWithOpenBreak(2)
    fireEvent.click(await screen.findByRole('button', { name: 'Put aligners back in' }))
    expect(await screen.findByRole('button', { name: 'Take aligners out' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not ask when saving fails', async () => {
    answerToggle(false)
    renderWithOpenBreak(4)
    fireEvent.click(await screen.findByRole('button', { name: 'Put aligners back in' }))
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves the time of the tap, not the time last shown', async () => {
    answerToggle(true)
    renderWithOpenBreak(2)
    const button = await screen.findByRole('button', { name: 'Put aligners back in' })
    // 40 seconds on, before the clock on screen moves.
    const tappedAt = Date.now() + 40_000
    vi.useFakeTimers({ now: tappedAt, toFake: ['Date'] })
    fireEvent.click(button)
    vi.useRealTimers()
    expect(actions.toggleAligners).toHaveBeenCalledWith(new Date(tappedAt))
    expect(await screen.findByRole('button', { name: 'Take aligners out' })).toBeInTheDocument()
  })

  it('counts two quick taps as one', async () => {
    let answer: (value: unknown) => void = () => {}
    actions.toggleAligners.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    renderWithOpenBreak(2)
    fireEvent.click(await screen.findByRole('button', { name: 'Put aligners back in' }))
    // Shown as back in at once, but not to be tapped again until it is saved.
    const next = await screen.findByRole('button', { name: 'Take aligners out' })
    expect(next).toBeDisabled()
    fireEvent.click(next)
    expect(actions.toggleAligners).toHaveBeenCalledTimes(1)
    answer({
      ok: true,
      value: { id: 'b1', treatmentId: 't1', startedAt: new Date(0), endedAt: new Date() },
    })
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Take aligners out' })).toBeEnabled(),
    )
  })
})
