import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosPhotoPicker } from './macros-photo-picker.component'

const photo = (name = 'meal.jpg') => new File(['meal'], name, { type: 'image/jpeg' })
const pick = (files: File[]) =>
  fireEvent.change(screen.getByLabelText('Meal photo'), { target: { files } })

it('is one button that leaves the camera or library choice to the phone', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} />)
  const input = screen.getByLabelText('Meal photo')
  const click = vi.spyOn(input, 'click')
  expect(screen.getAllByRole('button')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Add photo' }))
  expect(click).toHaveBeenCalled()
  expect(input).not.toHaveAttribute('capture')
  expect(input).not.toHaveAttribute('multiple')
})

it('passes on one photo, and nothing when the menu is closed', () => {
  const onPick = vi.fn()
  render(<MacrosPhotoPicker onPick={onPick} />)
  pick([])
  expect(onPick).not.toHaveBeenCalled()
  const file = photo()
  pick([file])
  expect(onPick).toHaveBeenCalledWith(file)
})

it('sends one photo one way and several the other', () => {
  const onPick = vi.fn()
  const onPickMany = vi.fn()
  render(<MacrosPhotoPicker onPick={onPick} onPickMany={onPickMany} />)
  expect(screen.getByLabelText('Meal photo')).toHaveAttribute('multiple')
  pick([])
  const files = [photo('a.jpg'), photo('b.jpg')]
  pick(files)
  expect(onPick).not.toHaveBeenCalled()
  expect(onPickMany).toHaveBeenCalledExactlyOnceWith(files)
  pick([files[0]!])
  expect(onPick).toHaveBeenCalledExactlyOnceWith(files[0])
})

it('can be just the icon, still named for screen readers', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} isIconOnly />)
  const button = screen.getByRole('button', { name: 'Add photo' })
  expect(button).toHaveTextContent('')
})

it('takes other button words', () => {
  render(<MacrosPhotoPicker onPick={vi.fn()} label="Change photo" />)
  expect(screen.getByRole('button', { name: 'Change photo' })).toBeInTheDocument()
})
