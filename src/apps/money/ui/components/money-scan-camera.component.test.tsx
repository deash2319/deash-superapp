import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MoneyScanCamera } from './money-scan-camera.component'

const camera = vi.hoisted(() => ({
  state: 'live' as 'starting' | 'live' | 'off',
  takePhoto: vi.fn<() => Promise<File | null>>(),
}))
vi.mock('../hooks/use-money-camera.hook', () => ({
  useMoneyCamera: () => ({ video: { current: null }, ...camera }),
}))

const photo = new File(['receipt'], 'receipt.jpg', { type: 'image/jpeg' })

const renderCamera = (isReading = false) => {
  const [onPhoto, onTypeItems] = [vi.fn(), vi.fn()]
  render(<MoneyScanCamera isReading={isReading} onPhoto={onPhoto} onTypeItems={onTypeItems} />)
  return { onPhoto, onTypeItems, shutter: screen.getByRole('button', { name: 'Take a photo' }) }
}

beforeEach(() => {
  camera.state = 'live'
  camera.takePhoto.mockReset().mockResolvedValue(photo)
})

describe('MoneyScanCamera', () => {
  it('takes a photo with one tap', async () => {
    const user = userEvent.setup()
    const { onPhoto, shutter } = renderCamera()
    await user.click(shutter)
    expect(onPhoto).toHaveBeenCalledWith(photo)
  })

  it('opens the phone’s own camera when the browser does not', async () => {
    const user = userEvent.setup()
    camera.state = 'off'
    const { onPhoto, shutter } = renderCamera()
    expect(screen.getByRole('status')).toHaveTextContent('The camera can’t open in this page.')
    const input = screen.getByLabelText('Photo from the camera app')
    const open = vi.spyOn(input, 'click')
    await user.click(shutter)
    expect(open).toHaveBeenCalledOnce()
    expect(input).toHaveAttribute('capture', 'environment')
    await user.upload(input, photo)
    expect(onPhoto).toHaveBeenCalledWith(photo)
  })

  it('opens it too when the live picture gives no photo', async () => {
    const user = userEvent.setup()
    camera.takePhoto.mockResolvedValue(null)
    const { onPhoto, shutter } = renderCamera()
    const open = vi.spyOn(screen.getByLabelText('Photo from the camera app'), 'click')
    await user.click(shutter)
    expect(open).toHaveBeenCalledOnce()
    expect(onPhoto).not.toHaveBeenCalled()
  })

  it('takes a photo from the album, or goes on to typing', async () => {
    const user = userEvent.setup()
    const { onPhoto, onTypeItems } = renderCamera()
    const open = vi.spyOn(screen.getByLabelText('Receipt photo'), 'click')
    await user.click(screen.getByRole('button', { name: 'Choose a photo' }))
    expect(open).toHaveBeenCalledOnce()
    await user.upload(screen.getByLabelText('Receipt photo'), photo)
    expect(onPhoto).toHaveBeenCalledWith(photo)
    await user.click(screen.getByRole('button', { name: 'Type items' }))
    expect(onTypeItems).toHaveBeenCalledOnce()
  })

  it('waits while a photo is being read', () => {
    const { shutter } = renderCamera(true)
    expect(screen.getByRole('status')).toHaveTextContent('Reading the receipt…')
    expect(shutter).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Type items' })).toBeDisabled()
  })
})
