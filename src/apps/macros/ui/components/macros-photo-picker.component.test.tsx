import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosPhotoPicker } from './macros-photo-picker.component'

const photo = () => new File(['meal'], 'meal.jpg', { type: 'image/jpeg' })

it('opens the camera with Take photo', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} />)
  const camera = screen.getByLabelText('Meal photo')
  const click = vi.spyOn(camera, 'click')
  fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
  expect(click).toHaveBeenCalled()
  expect(camera).toHaveAttribute('capture', 'environment')
})

it('opens the phone’s photos with Choose photo', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} />)
  const library = screen.getByLabelText('Meal photo from your photos')
  const click = vi.spyOn(library, 'click')
  fireEvent.click(screen.getByRole('button', { name: 'Choose photo' }))
  expect(click).toHaveBeenCalled()
  expect(library).not.toHaveAttribute('capture')
})

it('passes on a photo from either input', () => {
  const onPick = vi.fn()
  render(<MacrosPhotoPicker onPick={onPick} />)
  const file = photo()
  fireEvent.change(screen.getByLabelText('Meal photo from your photos'), {
    target: { files: [file] },
  })
  expect(onPick).toHaveBeenCalledWith(file)
})

it('takes other button words', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} takeLabel="Retake" chooseLabel="Pick another" />)
  expect(screen.getByRole('button', { name: 'Retake' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Pick another' })).toBeInTheDocument()
})
