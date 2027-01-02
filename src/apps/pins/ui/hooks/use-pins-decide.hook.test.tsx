import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { renderPins } from '../pins-test-kit'
import { usePinsDecide } from './use-pins-decide.hook'
import { usePinsStore } from './use-pins-store.hook'

vi.mock('@/lib/ui/undo-toast', () => ({ toastWithUndo: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
beforeEach(() => vi.clearAllMocks())

const Probe = () => {
  const { data } = usePinsStore()
  const decide = usePinsDecide()
  const waiting = data.places.filter(({ status }) => status === 'waiting')
  return (
    <>
      <p>{`${waiting.length} waiting`}</p>
      <button onClick={() => void decide(waiting.slice(0, 1), 'approved')}>One</button>
      <button onClick={() => void decide(waiting, 'rejected')}>All</button>
      <button onClick={() => void decide([], 'approved')}>None</button>
    </>
  )
}

it('approves one and takes it back with Undo', async () => {
  const user = userEvent.setup()
  await renderPins(<Probe />)
  await user.click(screen.getByRole('button', { name: 'One' }))
  expect(await screen.findByText('1 waiting')).toBeVisible()
  await waitFor(() => expect(toastWithUndo).toHaveBeenCalledOnce())
  const [words, undo] = vi.mocked(toastWithUndo).mock.calls[0]!
  expect(words).toBe('Halcyon added to Eat')
  undo()
  expect(await screen.findByText('2 waiting')).toBeVisible()
})

it('counts several, and does nothing with none', async () => {
  const user = userEvent.setup()
  await renderPins(<Probe />)
  await user.click(screen.getByRole('button', { name: 'None' }))
  await user.click(screen.getByRole('button', { name: 'All' }))
  await waitFor(() =>
    expect(toastWithUndo).toHaveBeenCalledExactlyOnceWith('2 places rejected', expect.anything()),
  )
})

it('names a place the other person changed first', async () => {
  const user = userEvent.setup()
  const decidePlaces = vi.fn(async ({ places }: { places: { id: string }[] }) => ({
    ok: true as const,
    value: { places: [], missedIds: places.map(({ id }) => id) },
  }))
  await renderPins(<Probe />, { client: { decidePlaces } })
  await user.click(screen.getByRole('button', { name: 'One' }))
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'Halcyon changed on another phone. Have another look.',
    ),
  )
  expect(toastWithUndo).not.toHaveBeenCalled()
  expect(await screen.findByText('2 waiting')).toBeVisible()
})
