import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMoneyCamera } from './use-money-camera.hook'

const stop = vi.fn()
const getUserMedia = vi.fn()
const stream = { getTracks: () => [{ stop }] }
const taken: (File | null)[] = []

const Camera = () => {
  const { video, state, takePhoto } = useMoneyCamera()
  return (
    <>
      <video ref={video} data-testid="video" />
      <output>{state}</output>
      <button onClick={async () => taken.push(await takePhoto())}>Take</button>
    </>
  )
}

const hide = (isHidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

beforeEach(() => {
  vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } })
  getUserMedia.mockResolvedValue(stream)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(new Blob(['photo'])),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  taken.length = 0
})

describe('useMoneyCamera', () => {
  it('opens the back camera, and lets go of it when the page is left', async () => {
    const { unmount } = render(<Camera />)
    expect(screen.getByRole('status')).toHaveTextContent('starting')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('live'))
    expect(getUserMedia).toHaveBeenCalledWith({
      video: expect.objectContaining({ facingMode: 'environment' }),
    })
    expect(stop).not.toHaveBeenCalled()
    unmount()
    expect(stop).toHaveBeenCalledOnce()
  })

  it('lets go while another app is open, and starts again after', async () => {
    render(<Camera />)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('live'))
    hide(true)
    expect(stop).toHaveBeenCalledOnce()
    hide(false)
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('live'))
  })

  it('lets go of a camera that opens after the page is left', async () => {
    let answer: (opened: unknown) => void = () => {}
    getUserMedia.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { unmount } = render(<Camera />)
    unmount()
    await act(async () => answer(stream))
    expect(stop).toHaveBeenCalledOnce()
  })

  it('is off when the person says no, or there is no camera to ask for', async () => {
    getUserMedia.mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    const { unmount } = render(<Camera />)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('off'))
    unmount()
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: undefined })
    render(<Camera />)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('off'))
  })

  it('takes what it sees as a photo, and nothing before it sees anything', async () => {
    render(<Camera />)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('live'))
    await act(async () => screen.getByRole('button').click())
    expect(taken).toEqual([null])
    Object.defineProperty(screen.getByTestId('video'), 'videoWidth', { value: 800 })
    await act(async () => screen.getByRole('button').click())
    expect(taken[1]).toMatchObject({ name: 'receipt.jpg', type: 'image/jpeg' })
  })
})
