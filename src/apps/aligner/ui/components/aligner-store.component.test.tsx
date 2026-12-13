import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerStore } from './aligner-store.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const Probe = () => {
  const { data, run, restart } = useAlignerStore()
  return (
    <>
      <p>{data.treatment ? `Extra days ${data.treatment.extraDays}` : 'No treatment'}</p>
      <button type="button" onClick={() => run((app) => app.keepTrayLonger(), 'Kept')}>
        Keep longer
      </button>
      <button type="button" onClick={() => run((app) => app.deleteOutBreak('missing'))}>
        Delete missing
      </button>
      <button type="button" onClick={() => restart('empty')}>
        Start empty
      </button>
    </>
  )
}

beforeEach(() => {
  toast.mockClear()
  toast.error.mockClear()
})

it('shows the screens once the data has loaded', async () => {
  render(
    <AlignerStore start="sample">
      <Probe />
    </AlignerStore>,
  )
  expect(await screen.findByText('Extra days 0')).toBeInTheDocument()
})

it('can start with no treatment', async () => {
  render(
    <AlignerStore start="empty">
      <Probe />
    </AlignerStore>,
  )
  expect(await screen.findByText('No treatment')).toBeInTheDocument()
})

it('refreshes the data and says so after a change', async () => {
  render(
    <AlignerStore start="sample">
      <Probe />
    </AlignerStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Keep longer' }))
  expect(await screen.findByText('Extra days 1')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Kept')
})

it('explains a failure in plain words and changes nothing', async () => {
  render(
    <AlignerStore start="sample">
      <Probe />
    </AlignerStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Delete missing' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.'))
  expect(screen.getByText('Extra days 0')).toBeInTheDocument()
})

it('starts again from nothing', async () => {
  render(
    <AlignerStore start="sample">
      <Probe />
    </AlignerStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Start empty' }))
  expect(await screen.findByText('No treatment')).toBeInTheDocument()
})
