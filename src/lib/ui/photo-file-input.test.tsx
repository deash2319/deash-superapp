import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PhotoFileInput } from './photo-file-input'

const photo = () => new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })

describe('PhotoFileInput', () => {
  it('opens the camera when asked to', () => {
    render(<PhotoFileInput label="Photo" capture="environment" onPick={vi.fn()} />)
    const input = screen.getByLabelText('Photo')
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', 'image/*')
    expect(input).toHaveAttribute('capture', 'environment')
  })

  it('offers the photo library when no camera is asked for', () => {
    render(<PhotoFileInput label="Photo from your album" onPick={vi.fn()} />)
    expect(screen.getByLabelText('Photo from your album')).not.toHaveAttribute('capture')
  })

  it('passes on the picked photo and empties itself for the next pick', () => {
    const onPick = vi.fn()
    render(<PhotoFileInput label="Photo" onPick={onPick} />)
    const input = screen.getByLabelText<HTMLInputElement>('Photo')
    const file = photo()
    fireEvent.change(input, { target: { files: [file] } })
    expect(onPick).toHaveBeenCalledWith(file)
    expect(input.value).toBe('')
  })

  it('says when nothing was picked', () => {
    const onPick = vi.fn()
    render(<PhotoFileInput label="Photo" onPick={onPick} />)
    fireEvent.change(screen.getByLabelText('Photo'), { target: { files: [] } })
    expect(onPick).toHaveBeenCalledWith(undefined)
  })

  it('takes several photos at once when asked to', () => {
    const onPick = vi.fn()
    const onPickMany = vi.fn()
    render(<PhotoFileInput label="Photos" onPick={onPick} onPickMany={onPickMany} />)
    const input = screen.getByLabelText<HTMLInputElement>('Photos')
    expect(input).toHaveAttribute('multiple')
    const files = [photo(), photo()]
    fireEvent.change(input, { target: { files } })
    expect(onPickMany).toHaveBeenCalledWith(files)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('hands its element to a ref, so a button can open it', () => {
    const ref = createRef<HTMLInputElement>()
    render(<PhotoFileInput ref={ref} label="Photo" onPick={vi.fn()} />)
    expect(ref.current).toBe(screen.getByLabelText('Photo'))
  })
})
