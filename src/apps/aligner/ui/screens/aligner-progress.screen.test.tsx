import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerProgressScreen } from './aligner-progress.screen'

const renderProgress = () =>
  render(
    <AlignerStore start="sample">
      <AlignerProgressScreen />
    </AlignerStore>,
  )

afterEach(() => {
  vi.restoreAllMocks()
})

it('shows how far through the treatment the wearer is', async () => {
  renderProgress()
  expect(await screen.findByRole('heading', { name: 'Tray 10 of 23' })).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: 'Treatment done' })).toHaveAttribute(
    'aria-valuenow',
    '39',
  )
  expect(screen.getByText('Week 9')).toBeInTheDocument()
})

it('keeps the tray one more week', async () => {
  renderProgress()
  expect(await screen.findByText(/^Day \d+ of 7 ·/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Keep 1 more week' }))
  expect(await screen.findByText(/^Day \d+ of 14 ·/)).toBeInTheDocument()
})

it('gives the tray section a smaller heading than the treatment', async () => {
  renderProgress()
  const heading = await screen.findByRole('heading', { name: 'This tray' })
  expect(heading).toHaveClass('text-sm')
  expect(heading).not.toHaveClass('type-heading')
})

it('starts the next tray after asking', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'Start tray 11' }))
  expect(confirm).toHaveBeenCalledWith('Start tray 11 now?')
  expect(await screen.findByRole('heading', { name: 'Tray 11 of 23' })).toBeInTheDocument()
})

it('leaves the tray alone when the wearer says no', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'Start tray 11' }))
  expect(screen.getByRole('heading', { name: 'Tray 10 of 23' })).toBeInTheDocument()
})

it('changes the total number of trays', async () => {
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'One tray more' }))
  expect(await screen.findByRole('heading', { name: 'Tray 10 of 24' })).toBeInTheDocument()
})

it('shows the last seven days', async () => {
  renderProgress()
  const week = await screen.findByRole('region', { name: 'Last 7 days' })
  expect(week.querySelectorAll('li[aria-label]')).toHaveLength(7)
})

it("shows someone else's progress with nothing to change", async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <AlignerProgressScreen />
    </AlignerStore>,
  )
  expect(await screen.findByRole('heading', { name: 'Tray 10 of 23' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Last 7 days' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
})
