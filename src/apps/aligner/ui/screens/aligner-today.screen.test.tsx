import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createAlignerMocks } from '../aligner-mock.constants'
import { AlignerTestStore } from '../aligner-test-store.component'
import { readNow } from '../hooks/use-aligner-now.hook'
import { AlignerTodayScreen } from './aligner-today.screen'

const renderToday = () =>
  render(
    <AlignerTestStore data={createAlignerMocks(readNow())}>
      <AlignerTodayScreen />
    </AlignerTestStore>,
  )

it('takes the aligners out and puts them back in', () => {
  renderToday()
  fireEvent.click(screen.getByRole('button', { name: 'Take aligners out' }))
  expect(screen.getByRole('status')).toHaveTextContent('Out for 0h 00m')

  fireEvent.click(screen.getByRole('button', { name: 'Put aligners back in' }))
  expect(screen.getByRole('button', { name: 'Take aligners out' })).toBeInTheDocument()
})

it('shows the tray in use', () => {
  renderToday()
  expect(screen.getByText('Tray 10 of 23')).toBeInTheDocument()
})

it('only offers the toggle on today', () => {
  renderToday()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  expect(screen.queryByRole('button', { name: 'Take aligners out' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add missed time out' })).toBeInTheDocument()
})
