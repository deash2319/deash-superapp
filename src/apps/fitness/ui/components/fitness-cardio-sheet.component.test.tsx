import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createMockFitnessContainer } from '../../server/fitness.container'
import { CardioSheet } from './fitness-cardio-sheet.component'
import { FitnessStore } from './fitness-store.component'

const renderSheet = () => {
  const app = createMockFitnessContainer('sample', new Date())
  const logCardio = vi.spyOn(app, 'logCardio')
  const onClose = vi.fn()
  render(
    <FitnessStore app={app}>
      <CardioSheet open onClose={onClose} />
    </FitnessStore>,
  )
  return { onClose, logCardio }
}

const fillRun = async () => {
  fireEvent.change(await screen.findByLabelText('Minutes'), { target: { value: '25' } })
  fireEvent.change(screen.getByLabelText('Distance (km)'), { target: { value: '5' } })
}

it('logs a run, shows its calories, then closes', async () => {
  const { onClose } = renderSheet()
  await fillRun()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/active kcal/)).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'Run logged' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(onClose).toHaveBeenCalled()
})

it('logs once however often Save is tapped', async () => {
  const { logCardio } = renderSheet()
  await fillRun()
  const save = screen.getByRole('button', { name: 'Save' })
  fireEvent.click(save)
  fireEvent.click(save)
  await screen.findByText(/active kcal/)
  expect(logCardio).toHaveBeenCalledTimes(1)
})
