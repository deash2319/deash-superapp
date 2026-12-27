import { fireEvent, render, screen, within } from '@testing-library/react'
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

it('starts the next tray after showing how this one went', async () => {
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'Start tray 11' }))
  const sheet = await screen.findByRole('dialog', { name: 'Start tray 11?' })
  expect(sheet).toHaveTextContent(/^Start tray 11\?.*Tray 10: \d+ days?/)
  fireEvent.click(within(sheet).getByRole('button', { name: 'Start tray 11' }))
  expect(await screen.findByRole('heading', { name: 'Tray 11 of 23' })).toBeInTheDocument()
})

it('leaves the tray alone when the wearer cancels', async () => {
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'Start tray 11' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Tray 10 of 23' })).toBeInTheDocument()
})

it('shows how each tray went', async () => {
  renderProgress()
  const trays = await screen.findByRole('region', { name: 'Your trays' })
  expect(within(trays).getAllByRole('listitem')[0]).toHaveTextContent(/^Tray 10Day \d+ of 7In now$/)
})

it('changes the total number of trays', async () => {
  renderProgress()
  fireEvent.click(await screen.findByRole('button', { name: 'One tray more' }))
  expect(await screen.findByRole('heading', { name: 'Tray 10 of 24' })).toBeInTheDocument()
})

it('shows the month first, and the last seven days on Week', async () => {
  renderProgress()
  const wear = await screen.findByRole('region', { name: 'Wear time' })
  expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
  expect(wear.querySelectorAll('[data-face]').length).toBeGreaterThan(27)
  fireEvent.click(screen.getByRole('button', { name: 'Week' }))
  expect(wear.querySelectorAll('li[aria-label]')).toHaveLength(7)
})

it("shows someone else's progress with nothing to change", async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <AlignerProgressScreen />
    </AlignerStore>,
  )
  expect(await screen.findByRole('heading', { name: 'Tray 10 of 23' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Wear time' })).toBeInTheDocument()
  for (const name of [/^Start tray/, 'Keep 1 more week', 'One tray fewer', 'One tray more']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  }
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
})

it('opens a tray from Your trays as its week in the wear card', async () => {
  renderProgress()
  const trays = await screen.findByRole('region', { name: 'Your trays' })
  const [, earlier] = within(trays).getAllByRole('button', { name: /^Tray \d/ })
  fireEvent.click(earlier!)
  fireEvent.click(screen.getByRole('button', { name: 'View week' }))
  const wear = screen.getByRole('region', { name: 'Wear time' })
  expect(within(wear).getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(wear).getByText(/ to /)).toBeInTheDocument()
})

it('adds one week, not two, when tapped twice', async () => {
  renderProgress()
  const keep = await screen.findByRole('button', { name: 'Keep 1 more week' })
  fireEvent.click(keep)
  fireEvent.click(keep)
  await vi.waitFor(() => expect(keep).toBeEnabled())
  expect(screen.getByText(/^Day \d+ of 14 ·/)).toBeInTheDocument()
})
