import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerStore } from '../components/aligner-store.component'
import { AlignerPhotosScreen } from './aligner-photos.screen'

const renderPhotos = () =>
  render(
    <AlignerStore start="sample">
      <AlignerPhotosScreen />
    </AlignerStore>,
  )

it('offers to take this week’s photos when there are none yet', async () => {
  renderPhotos()
  const thisWeek = await screen.findByRole('region', { name: 'This week' })
  expect(within(thisWeek).getByRole('heading', { name: 'Week 9' })).toBeInTheDocument()
  fireEvent.click(within(thisWeek).getByRole('button', { name: "Take this week's photos" }))
  expect(await screen.findByRole('dialog', { name: 'Week 9' })).toBeInTheDocument()
})

it('lists earlier weeks newest first, with their notes', async () => {
  renderPhotos()
  const past = await screen.findByRole('region', { name: 'Past weeks' })
  const weeks = within(past)
    .getAllByRole('button')
    .map((button) => button.textContent?.match(/^Week \d+/)?.[0])
  expect(weeks).toEqual(['Week 8', 'Week 7', 'Week 6', 'Week 5', 'Week 3', 'Week 2', 'Week 1'])
  expect(within(past).getByText('New attachments on the top teeth')).toBeInTheDocument()
})

it('opens an earlier week to change it', async () => {
  renderPhotos()
  const past = await screen.findByRole('region', { name: 'Past weeks' })
  fireEvent.click(within(past).getAllByRole('button')[0]!)
  expect(await screen.findByRole('dialog', { name: 'Week 8' })).toBeInTheDocument()
})

it('links to the comparison from the Past weeks heading once there are two weeks', async () => {
  renderPhotos()
  const past = await screen.findByRole('region', { name: 'Past weeks' })
  expect(within(past).getByRole('link', { name: 'Compare' })).toHaveAttribute(
    'href',
    '/aligner/photos/compare',
  )
})

it("shows someone else's photos with nothing to take, edit or open", async () => {
  render(
    <AlignerStore start="shared" view="shared">
      <AlignerPhotosScreen />
    </AlignerStore>,
  )
  const thisWeek = await screen.findByRole('region', { name: 'This week' })
  expect(within(thisWeek).getByText('No photos yet this week.')).toBeInTheDocument()
  expect(within(thisWeek).queryByRole('button')).not.toBeInTheDocument()
  const past = screen.getByRole('region', { name: 'Past weeks' })
  expect(within(past).queryByRole('button')).not.toBeInTheDocument()
  expect(within(past).getAllByRole('article')).toHaveLength(7)
  // The photos are signed once the screen shows, so they appear a moment later.
  expect((await within(past).findAllByRole('img')).length).toBeGreaterThan(0)
  expect(within(past).getByRole('link', { name: 'Compare' })).toBeInTheDocument()
})
