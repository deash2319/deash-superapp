import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PLAIN_CHOICE } from '../hooks/use-nook-cover-reader.hook'
import { renderNook } from '../nook-test-kit'
import { NookOwnCover } from './nook-own-cover.component'

const reader = vi.hoisted(() => ({ fromCatalogue: vi.fn(), fromFile: vi.fn(), fromLink: vi.fn() }))
vi.mock('../hooks/use-nook-cover-reader.hook', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/use-nook-cover-reader.hook')>()),
  useNookCoverReader: () => reader,
}))

const onChoose = vi.fn()
const onClose = vi.fn()
const open = () =>
  renderNook(<NookOwnCover title="T" author={null} isOpen onClose={onClose} onChoose={onChoose} />)
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => vi.clearAllMocks())

it('takes a photo', async () => {
  reader.fromFile.mockResolvedValue(PLAIN_CHOICE)
  await open()
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText('Picture from your photos'), { target: { files: [file] } })
  await waitFor(() => expect(onChoose).toHaveBeenCalledWith(PLAIN_CHOICE))
  expect(reader.fromFile).toHaveBeenCalledWith(file)
  expect(onClose).toHaveBeenCalled()
})

it('says what to do when a link’s site refuses', async () => {
  reader.fromLink.mockResolvedValue(null)
  await open()
  press('Paste a link to a picture')
  fireEvent.change(screen.getByLabelText('Link to a picture'), {
    target: { value: 'https://x.y/a' },
  })
  press('Use it')
  expect(await screen.findByRole('alert')).toHaveTextContent('take a screenshot')
  expect(onClose).not.toHaveBeenCalled()
})

it('offers a plain cover', async () => {
  await open()
  press('Use the plain cover')
  expect(onChoose).toHaveBeenCalledWith(PLAIN_CHOICE)
})
