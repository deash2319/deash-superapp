import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { requestSong, withdrawSong } from '../../server/wedding-guest.actions'
import { WeddingGuestSongs } from './wedding-guest-songs.component'

vi.mock('../../server/wedding-guest.actions', () => ({
  requestSong: vi.fn(),
  withdrawSong: vi.fn(),
}))

beforeEach(() => vi.clearAllMocks())

const auntie = {
  id: 's1',
  url: null,
  title: 'Dancing Queen',
  artist: 'ABBA',
  byName: 'Auntie May',
  mine: false,
}

it('song form needs a link or a title; shows the group’s songs with who asked', async () => {
  vi.mocked(requestSong).mockResolvedValue({ ok: true, value: 's2' })
  vi.mocked(withdrawSong).mockResolvedValue({ ok: true, value: undefined })
  render(<WeddingGuestSongs songs={[auntie]} />)
  expect(screen.getByText('Dancing Queen — ABBA')).toBeInTheDocument()
  expect(screen.getByText('Asked for by Auntie May')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Take back Dancing Queen/ })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Add song' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Add a link, or the song’s title.')
  expect(requestSong).not.toHaveBeenCalled()

  fireEvent.change(screen.getByLabelText(/^Link/), { target: { value: 'https://youtu.be/abc' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add song' }))
  expect(await screen.findByText('Asked for by you')).toBeInTheDocument()
  expect(requestSong).toHaveBeenCalledWith({
    url: 'https://youtu.be/abc',
    title: null,
    artist: null,
  })

  fireEvent.click(screen.getByRole('button', { name: 'Take back https://youtu.be/abc' }))
  await vi.waitFor(() => expect(withdrawSong).toHaveBeenCalledWith('s2'))
  expect(screen.queryByText('Asked for by you')).not.toBeInTheDocument()
})

it('asks for the whole link', async () => {
  render(<WeddingGuestSongs songs={[]} />)
  fireEvent.change(screen.getByLabelText(/^Link/), { target: { value: 'youtu.be/abc' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add song' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('starting https://')
})
