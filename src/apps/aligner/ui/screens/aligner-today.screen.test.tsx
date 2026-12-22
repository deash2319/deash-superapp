import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerTodayScreen } from './aligner-today.screen'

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
