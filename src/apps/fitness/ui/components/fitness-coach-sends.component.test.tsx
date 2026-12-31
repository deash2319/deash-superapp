import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CoachSends } from './fitness-coach-sends.component'
import { FitnessStore } from './fitness-store.component'

const renderSends = (start: 'sample' | 'empty', sendFeelings = true) => {
  const onSendFeelings = vi.fn()
  render(
    <FitnessStore start={start}>
      <CoachSends sendFeelings={sendFeelings} onSendFeelings={onSendFeelings} />
    </FitnessStore>,
  )
  return onSendFeelings
}

it('lists feelings, training and injuries, and lets feelings be kept back', async () => {
  const onSendFeelings = renderSends('sample')
  await userEvent.click(await screen.findByText('What the coach is told about your body'))
  expect(screen.getByText('Lower back')).toBeInTheDocument()
  expect(screen.getByText('too sore')).toBeInTheDocument()
  expect(screen.getByText('Left shoulder')).toBeInTheDocument()
  // The injury's own note is never sent, so it isn't listed either.
  expect(screen.queryByText(/Twinges/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('switch', { name: /How you felt/ }))
  expect(onSendFeelings).toHaveBeenCalledWith(false)
})

it('hides feelings that are kept back', async () => {
  renderSends('sample', false)
  await screen.findByText('What the coach is told about your body')
  expect(screen.queryByText('too sore')).not.toBeInTheDocument()
})

it('says so when there is nothing recent', async () => {
  renderSends('empty')
  expect(await screen.findByText(/No entry from the last three days/)).toBeInTheDocument()
  expect(screen.getByText('No sets logged.')).toBeInTheDocument()
})
