import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FitnessStore } from './fitness-store.component'
import { BodyWeightSheet } from './fitness-body-weight-sheet.component'

const renderSheet = () => {
  const onClose = vi.fn()
  render(
    <FitnessStore start="sample">
      <BodyWeightSheet open today="2026-12-12" lastKg={72} onClose={onClose} />
    </FitnessStore>,
  )
  return onClose
}

it('starts from the last weight and saves a new one', async () => {
  const onClose = renderSheet()
  const form = await screen.findByRole('form', { name: 'Body weight' })
  expect(within(form).getByLabelText('Weight (kg)')).toHaveValue('72')
  fireEvent.change(within(form).getByLabelText('Weight (kg)'), { target: { value: '71.4' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
})

it('refuses a weight out of range', async () => {
  renderSheet()
  const form = await screen.findByRole('form', { name: 'Body weight' })
  fireEvent.change(within(form).getByLabelText('Weight (kg)'), { target: { value: '4' } })
  fireEvent.submit(form)
  expect(await screen.findByRole('alert')).toHaveTextContent('between 20 and 400')
})
