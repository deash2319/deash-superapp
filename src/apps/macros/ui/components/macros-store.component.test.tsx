import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import {
  deleteFoodEntryAction,
  getMacrosOverviewAction,
  restoreFoodEntryAction,
  saveFoodEntryAction,
  saveTargetsAction,
} from '../../server/macros.actions'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { createMockMacrosClient, MacrosStore } from './macros-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
vi.mock('../../server/macros.actions', () => ({
  getMacrosOverviewAction: vi.fn(),
  saveFoodEntryAction: vi.fn(),
  deleteFoodEntryAction: vi.fn(),
  restoreFoodEntryAction: vi.fn(),
  saveTargetsAction: vi.fn(),
}))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const Probe = () => {
  const { data, run, restart } = useMacrosStore()
  return (
    <>
      <p>{`${data.entries.length} foods`}</p>
      <button onClick={() => void run((app) => app.deleteFoodEntry('no-such-food'))}>
        Bad delete
      </button>
      <button onClick={() => void run((app) => app.deleteFoodEntry('mock-2026-12-12-0'), 'Gone')}>
        Good delete
      </button>
      {restart && (
        <>
          <button onClick={() => restart('empty')}>Empty</button>
          <button onClick={() => restart('sample')}>Sample</button>
        </>
      )}
    </>
  )
}

const renderStore = () =>
  render(
    <MacrosStore start="sample">
      <Probe />
    </MacrosStore>,
  )

it('loads the sample data before showing the screens', async () => {
  renderStore()
  expect(await screen.findByText(/^\d+ foods$/)).toBeInTheDocument()
})

it('refreshes after a change and says it worked', async () => {
  renderStore()
  const before = Number((await screen.findByText(/foods$/)).textContent?.split(' ')[0])
  fireEvent.click(screen.getByRole('button', { name: 'Good delete' }))
  expect(await screen.findByText(`${before - 1} foods`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Gone')
})

it('says what went wrong when a change fails', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Bad delete' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That food is gone. Try again.'))
})

it('starts again from nothing or from the sample', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 foods')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Sample' }))
  expect(await screen.findByText(/^[1-9]\d* foods$/)).toBeInTheDocument()
})

describe('on the database', () => {
  const EMPTY = { targets: { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 }, entries: [] }
  const overview = { ...EMPTY, usesDefaultTargets: true, burns: [], marks: [] }

  const renderDatabase = () =>
    render(
      <MacrosStore start="database">
        <Probe />
      </MacrosStore>,
    )

  it('loads through the server actions, and cannot start the sample again', async () => {
    vi.mocked(getMacrosOverviewAction).mockResolvedValue({ ok: true, value: overview })
    renderDatabase()
    expect(await screen.findByText('0 foods')).toBeInTheDocument()
    expect(getMacrosOverviewAction).toHaveBeenCalledWith('2026-10-14')
    expect(screen.queryByRole('button', { name: 'Empty' })).not.toBeInTheDocument()
  })

  it('starts ready with initial data and makes no load call', async () => {
    render(
      <MacrosStore start="database" initial={overview}>
        <Probe />
      </MacrosStore>,
    )
    expect(screen.getByText('0 foods')).toBeInTheDocument()
    await Promise.resolve()
    expect(getMacrosOverviewAction).not.toHaveBeenCalled()
  })

  it('loads from the browser when initial is null', async () => {
    vi.mocked(getMacrosOverviewAction).mockResolvedValue({ ok: true, value: overview })
    render(
      <MacrosStore start="database" initial={null}>
        <Probe />
      </MacrosStore>,
    )
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(await screen.findByText('0 foods')).toBeInTheDocument()
    expect(getMacrosOverviewAction).toHaveBeenCalledTimes(1)
  })

  it('runs a change on the server, then reads again', async () => {
    vi.mocked(getMacrosOverviewAction).mockResolvedValue({ ok: true, value: overview })
    vi.mocked(deleteFoodEntryAction).mockResolvedValue({ ok: true, value: undefined })
    renderDatabase()
    fireEvent.click(await screen.findByRole('button', { name: 'Good delete' }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Gone'))
    expect(deleteFoodEntryAction).toHaveBeenCalledWith('mock-2026-12-12-0')
    expect(getMacrosOverviewAction).toHaveBeenCalledTimes(2)
  })

  it('says plainly when the server cannot be reached during a change', async () => {
    vi.mocked(getMacrosOverviewAction).mockResolvedValue({ ok: true, value: overview })
    vi.mocked(deleteFoodEntryAction).mockRejectedValue(new Error('offline'))
    renderDatabase()
    fireEvent.click(await screen.findByRole('button', { name: 'Good delete' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'That did not go through. Check your connection and try again.',
      ),
    )
  })

  it('shows why it could not load, and tries again', async () => {
    vi.mocked(getMacrosOverviewAction)
      .mockResolvedValueOnce({ ok: false, error: 'no-household' })
      .mockResolvedValueOnce({ ok: true, value: overview })
    renderDatabase()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your account is not in a household yet, so nothing can be saved.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('0 foods')).toBeInTheDocument()
  })

  it('shows an error when loading throws', async () => {
    vi.mocked(getMacrosOverviewAction).mockRejectedValue(new Error('offline'))
    renderDatabase()
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection')
  })

  it('passes each change to its own server action', async () => {
    vi.mocked(getMacrosOverviewAction).mockResolvedValue({ ok: true, value: overview })
    vi.mocked(saveFoodEntryAction).mockResolvedValue({ ok: false, error: 'not-found' })
    vi.mocked(restoreFoodEntryAction).mockResolvedValue({ ok: false, error: 'not-found' })
    vi.mocked(saveTargetsAction).mockResolvedValue({ ok: false, error: 'signed-out' })
    const Changes = () => {
      const { run } = useMacrosStore()
      const targets = { calories: 1900, proteinG: 1, carbsG: 1, fatG: 1 }
      return (
        <>
          <button onClick={() => void run((app) => app.saveTargets(targets))}>Targets</button>
          <button onClick={() => void run((app) => app.restoreFoodEntry('x'))}>Restore</button>
          <button
            onClick={() => void run((app) => app.saveFoodEntry({ id: 'x', draft: {} as never }))}
          >
            Save
          </button>
        </>
      )
    }
    render(
      <MacrosStore start="database">
        <Changes />
      </MacrosStore>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Targets' }))
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(saveFoodEntryAction).toHaveBeenCalled())
    expect(saveTargetsAction).toHaveBeenCalledWith({
      calories: 1900,
      proteinG: 1,
      carbsG: 1,
      fatG: 1,
    })
    expect(restoreFoodEntryAction).toHaveBeenCalledWith('x')
  })
})

describe('createMockMacrosClient', () => {
  it('reads the sample data as a successful result', async () => {
    const result = await createMockMacrosClient('empty').getOverview('2026-12-01')
    expect(result).toMatchObject({ ok: true, value: { entries: [] } })
  })
})
