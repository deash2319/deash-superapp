import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlignerPhotoDate } from './aligner-photo-date.component'

const renderDate = () => {
  const onUse = vi.fn()
  const onKeep = vi.fn()
  render(<AlignerPhotoDate day="Mon, 14 Dec" week={8} onUse={onUse} onKeep={onKeep} />)
  return { onUse, onKeep }
}

it('says when the photo was taken and in which week', () => {
  renderDate()
  expect(screen.getByRole('region', { name: 'When the photo was taken' })).toHaveTextContent(
    'Taken on Mon, 14 Dec, in week 8. Save these photos for that day?',
  )
})

it('uses the photo’s day when asked', () => {
  const { onUse, onKeep } = renderDate()
  fireEvent.click(screen.getByRole('button', { name: 'Use Mon, 14 Dec' }))
  expect(onUse).toHaveBeenCalled()
  expect(onKeep).not.toHaveBeenCalled()
})

it('keeps today when asked', () => {
  const { onUse, onKeep } = renderDate()
  fireEvent.click(screen.getByRole('button', { name: 'Keep today' }))
  expect(onKeep).toHaveBeenCalled()
  expect(onUse).not.toHaveBeenCalled()
})
