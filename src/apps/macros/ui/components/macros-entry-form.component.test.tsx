import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosEntryForm, type EntryFormValues } from './macros-entry-form.component'

const initial: EntryFormValues = {
  name: 'Chicken rice',
  meal: 'lunch',
  nutrition: { calories: 610, proteinG: 30, carbsG: 72, fatG: 22 },
  note: '',
}

const renderForm = (values = initial) => {
  const onSubmit = vi.fn()
  render(<MacrosEntryForm initial={values} submitLabel="Save" onSubmit={onSubmit} />)
  return onSubmit
}

it('saves the food as typed, with the meal picked', () => {
  const onSubmit = renderForm()
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: '  Duck rice ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Dinner' }))
  fireEvent.change(screen.getByLabelText('Calories (kcal)'), { target: { value: '650' } })
  fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'less rice' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSubmit).toHaveBeenCalledWith({
    name: 'Duck rice',
    meal: 'dinner',
    nutrition: { calories: 650, proteinG: 30, carbsG: 72, fatG: 22 },
    note: 'less rice',
  })
})

it('marks the picked meal', () => {
  renderForm()
  expect(screen.getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Breakfast' })).toHaveAttribute('aria-pressed', 'false')
})

it('asks for a name before saving', () => {
  const onSubmit = renderForm({ ...initial, name: '' })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Name the food.')
  expect(onSubmit).not.toHaveBeenCalled()
})

it('refuses a negative number', () => {
  const onSubmit = renderForm()
  fireEvent.change(screen.getByLabelText('Fat (g)'), { target: { value: '-5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
})

it('points out macros that do not add up to the calories', () => {
  renderForm()
  expect(screen.queryByText(/Check one is not missing/)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Calories (kcal)'), { target: { value: '1200' } })
  expect(screen.getByText(/The macros add up to about 606 kcal/)).toBeInTheDocument()
})

it('treats empty boxes as zero', () => {
  const onSubmit = renderForm({
    ...initial,
    nutrition: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    name: 'Water',
  })
  fireEvent.change(screen.getByLabelText('Calories (kcal)'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({ nutrition: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 } }),
  )
})

it('saves once however often Save is tapped, then can save again', async () => {
  let finish: () => void = () => {}
  const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  render(<MacrosEntryForm initial={initial} submitLabel="Save" onSubmit={onSubmit} />)
  const save = screen.getByRole('button', { name: 'Save' })
  fireEvent.click(save)
  fireEvent.click(save)
  expect(onSubmit).toHaveBeenCalledTimes(1)
  expect(save).toBeDisabled()
  finish()
  await vi.waitFor(() => expect(save).toBeEnabled())
})
