import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { shrinkPhoto } from '@/lib/photo/photo-shrink'
import { toast } from '@/lib/ui/toast'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { renderPins, SAMPLE } from '../pins-test-kit'
import { PinsStillPicker } from './pins-still-picker.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
vi.mock('@/lib/photo/photo-shrink', async (original) => ({
  ...(await original<typeof import('@/lib/photo/photo-shrink')>()),
  shrinkPhoto: vi.fn(),
}))
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:a')
  URL.revokeObjectURL = vi.fn()
  vi.mocked(shrinkPhoto).mockResolvedValue({
    mimeType: 'image/jpeg',
    base64: `/9j/${'A'.repeat(396)}`,
  })
})

const Picker = () => {
  const { data } = usePinsStore()
  const place = data.places.find(({ id }) => id === SAMPLE.waiting)!
  return (
    <PinsStillPicker
      place={place}
      stills={data.stills.filter(({ placeId }) => placeId === place.id)}
    />
  )
}
const pressed = () => screen.getByRole('button', { pressed: true })

it('picks a cover', async () => {
  const user = userEvent.setup()
  await renderPins(<Picker />)
  expect(pressed()).toHaveAccessibleName('Photo 1')
  await user.click(screen.getByRole('button', { name: 'Photo 3' }))
  await waitFor(() => expect(pressed()).toHaveAccessibleName('Photo 3'))
})

it('adds our own photo as the cover', async () => {
  const user = userEvent.setup()
  await renderPins(<Picker />)
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
  await user.upload(screen.getByLabelText('Photo of Halcyon'), file)
  await waitFor(() => expect(pressed()).toHaveAccessibleName('Photo 4'))
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:a')
})

it('says when a photo cannot be read', async () => {
  const user = userEvent.setup()
  vi.mocked(shrinkPhoto).mockRejectedValue(new Error('not an image'))
  await renderPins(<Picker />)
  await user.upload(
    screen.getByLabelText('Photo of Halcyon'),
    new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
  )
  await waitFor(() => expect(toast.error).toHaveBeenCalled())
  expect(pressed()).toHaveAccessibleName('Photo 1')
})
