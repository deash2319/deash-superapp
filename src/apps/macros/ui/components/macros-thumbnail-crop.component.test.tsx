import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Crop } from '../../domain/macros-thumbnail.entity'
import { MacrosThumbnailCrop } from './macros-thumbnail-crop.component'

const photo = (crop: Crop = { size: 3000, x: 500, y: 0 }, setCrop = vi.fn()) => ({
  preview: 'blob:meal',
  size: { width: 4000, height: 3000 },
  crop,
  cropSource: 'centre' as const,
  setCrop,
})

describe('MacrosThumbnailCrop', () => {
  it('shows only the square of the photo, and says who chose it', () => {
    render(<MacrosThumbnailCrop photo={photo()} />)
    const picture = screen.getByRole('img', { name: 'Thumbnail of the meal' })
    expect(picture.style.width).toMatch(/^133\.3/)
    expect(picture.style.left).toMatch(/^-16\.6/)
    expect(picture.style.top).toBe('0%')
    expect(screen.getByText('Thumbnail: the middle of the photo.')).toBeInTheDocument()
  })

  it('zooms with the slider while adjusting', () => {
    const setCrop = vi.fn()
    render(<MacrosThumbnailCrop photo={photo(undefined, setCrop)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Adjust thumbnail' }))
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } })
    expect(setCrop).toHaveBeenCalledWith({ size: 1500, x: 1250, y: 750 })
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })

  it('moves the square the other way to a drag, in photo pixels', () => {
    const setCrop = vi.fn()
    render(<MacrosThumbnailCrop photo={photo({ size: 1500, x: 1250, y: 750 }, setCrop)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Adjust thumbnail' }))
    const frame = screen.getByRole('application', { name: 'Drag to move the thumbnail' })
    frame.getBoundingClientRect = () => ({ width: 300 }) as DOMRect
    fireEvent.pointerDown(frame, { clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(frame, { clientX: 130, clientY: 90, pointerId: 1 })
    // 30 px right on a 300 px frame showing 1500 px of photo: the square goes 150 px left.
    expect(setCrop).toHaveBeenLastCalledWith({ size: 1500, x: 1100, y: 800 })
    fireEvent.pointerUp(frame)
    fireEvent.pointerMove(frame, { clientX: 200, clientY: 200 })
    expect(setCrop).toHaveBeenCalledTimes(1)
  })

  it('takes the photo off when asked, and shows nothing without one', () => {
    const onRemove = vi.fn()
    const { rerender } = render(<MacrosThumbnailCrop photo={photo()} onRemove={onRemove} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }))
    expect(onRemove).toHaveBeenCalled()
    rerender(<MacrosThumbnailCrop photo={{ ...photo(), preview: null }} />)
    expect(screen.queryByRole('region', { name: 'Thumbnail' })).not.toBeInTheDocument()
  })
})
