import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { getPinsOverviewAction } from '../../server/pins.actions'
import { createMockPinsContainer } from '../../server/pins.container'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { createMockPinsClient, PinsStore } from './pins-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
vi.mock('../../server/pins.actions', async (original) =>
  Object.fromEntries(
    Object.keys(await original<typeof import('../../server/pins.actions')>()).map((name) => [
      name,
      vi.fn(),
    ]),
  ),
)
beforeEach(() => {
  vi.mocked(toast.error).mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

const Probe = () => {
  const { data, run, restart } = usePinsStore()
  const rename = () =>
    run((app) => app.saveSettings({ country: 'KR' }), {
      show: (now) => ({ ...now, settings: { ...now.settings, country: 'KR' } }),
    })
  return (
    <>
      <p>{`${data.places.length} places, ${data.settings.country}`}</p>
      <button onClick={() => void rename()}>Go to Korea</button>
      {restart && <button onClick={() => restart('empty')}>Empty</button>}
    </>
  )
}

it('starts from what the server read, without asking again', async () => {
  const initial = await createMockPinsContainer('sample', new Date()).getOverview()
  render(
    <PinsStore start="database" initial={initial}>
      <Probe />
    </PinsStore>,
  )
  expect(screen.getByText('9 places, SG')).toBeVisible()
  expect(getPinsOverviewAction).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Empty' })).toBeNull()
})

it('shows a change at once and keeps it', async () => {
  const user = userEvent.setup()
  render(
    <PinsStore start="sample">
      <Probe />
    </PinsStore>,
  )
  await user.click(await screen.findByRole('button', { name: 'Go to Korea' }))
  expect(await screen.findByText('9 places, KR')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 places, SG')).toBeVisible()
})

it('puts a change back when it could not be saved, and says why', async () => {
  const user = userEvent.setup()
  const client = {
    ...createMockPinsClient('sample'),
    saveSettings: async () => ({ ok: false as const, error: 'failed' as const }),
  }
  render(
    <PinsStore start="sample" client={client}>
      <Probe />
    </PinsStore>,
  )
  await user.click(await screen.findByRole('button', { name: 'Go to Korea' }))
  expect(await screen.findByText('9 places, SG')).toBeVisible()
  expect(toast.error).toHaveBeenCalledWith('That did not go through. Try again in a minute.')
})

it('offers to try again when nothing could be loaded', async () => {
  const user = userEvent.setup()
  const good = createMockPinsClient('sample')
  const getOverview = vi
    .fn(good.getOverview)
    .mockResolvedValueOnce({ ok: false, error: 'signed-out' })
  render(
    <PinsStore start="sample" client={{ ...good, getOverview }}>
      <Probe />
    </PinsStore>,
  )
  expect(await screen.findByText('Places could not load')).toBeVisible()
  await act(() => user.click(screen.getByRole('button', { name: 'Try again' })))
  expect(await screen.findByText('9 places, SG')).toBeVisible()
})
