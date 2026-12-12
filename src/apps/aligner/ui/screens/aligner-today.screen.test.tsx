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

it('only offers the toggle on today', async () => {
  renderToday()
  fireEvent.click(await screen.findByRole('button', { name: 'Previous day' }))
  expect(screen.queryByRole('button', { name: 'Take aligners out' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add missed time out' })).toBeInTheDocument()
})
