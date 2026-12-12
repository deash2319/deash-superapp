import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FitnessStore } from './fitness-store.component'
import { CardioSheet } from './fitness-cardio-sheet.component'

const renderSheet = () => {
  const onClose = vi.fn()
  render(
    <FitnessStore start="sample">
      <CardioSheet open onClose={onClose} />
    </FitnessStore>,
  )
  return onClose
}

it('logs a run and closes', async () => {
  const onClose = renderSheet()
  fireEvent.change(await screen.findByLabelText('Minutes'), { target: { value: '25' } })
  fireEvent.change(screen.getByLabelText('Distance (km)'), { target: { value: '5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
})

it('asks for minutes before saving', async () => {
  const onClose = renderSheet()
  fireEvent.submit(await screen.findByRole('form', { name: 'Cardio' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter at least one minute')
  expect(onClose).not.toHaveBeenCalled()
})
