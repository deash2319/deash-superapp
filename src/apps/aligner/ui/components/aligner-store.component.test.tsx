import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerStore, liveAligner, shrinkPhoto, toCheckinForm } from './aligner-store.component'

const EMPTY_OVERVIEW = { treatment: null, breaks: [], checkins: [], photoUrls: {} }

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

// The server actions stand in for the database; each test says what they answer.
const actions = vi.hoisted(() => ({
  getOverview: vi.fn(),
  keepTrayLonger: vi.fn(),
  saveCheckin: vi.fn(),
}))
vi.mock('../../server/aligner.actions', () => actions)

const Probe = () => {
  const { data, run } = useAlignerStore()
  return (
    <>
      <p>{data.treatment ? `Extra days ${data.treatment.extraDays}` : 'No treatment'}</p>
      <button type="button" onClick={() => run((app) => app.keepTrayLonger(), 'Kept')}>
        Keep longer
      </button>
      <button type="button" onClick={() => run((app) => app.deleteOutBreak('missing'))}>
        Delete missing
      </button>
    </>
  )
}

const renderStore = (start: 'live' | 'sample' | 'empty') =>
  render(
    <AlignerStore start={start}>
      <Probe />
    </AlignerStore>,
  )

beforeEach(() => {
  toast.mockClear()
  toast.error.mockClear()
  Object.values(actions).forEach((action) => action.mockReset())
})

describe('on sample data', () => {
  it('shows the screens once the data has loaded', async () => {
    renderStore('sample')
    expect(await screen.findByText('Extra days 0')).toBeInTheDocument()
  })

  it('can start with no treatment', async () => {
    renderStore('empty')
    expect(await screen.findByText('No treatment')).toBeInTheDocument()
  })

  it('refreshes the data and says so after a change', async () => {
    renderStore('sample')
    fireEvent.click(await screen.findByRole('button', { name: 'Keep longer' }))
    expect(await screen.findByText('Extra days 1')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Kept')
  })

  it('explains a failure in plain words and changes nothing', async () => {
    renderStore('sample')
    fireEvent.click(await screen.findByRole('button', { name: 'Delete missing' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.'),
    )
    expect(screen.getByText('Extra days 0')).toBeInTheDocument()
  })
})

describe('on saved data', () => {
  it('loads through the server actions', async () => {
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    renderStore('live')
    expect(await screen.findByText('No treatment')).toBeInTheDocument()
    expect(actions.getOverview).toHaveBeenCalled()
  })

  it('offers to try again when loading fails, and loads on retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    actions.getOverview.mockRejectedValueOnce(new Error('offline'))
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    renderStore('live')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the database')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No treatment')).toBeInTheDocument()
  })

  it('says so when a change cannot reach the database', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    actions.keepTrayLonger.mockRejectedValue(new Error('offline'))
    renderStore('live')
    fireEvent.click(await screen.findByRole('button', { name: 'Keep longer' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not reach the database. Check your connection and try again.',
      ),
    )
  })
})

describe('liveAligner', () => {
  it('sends a check-in to the server as a form', async () => {
    actions.saveCheckin.mockResolvedValue({ ok: true, value: null })
    const photo = new Blob(['jpg'], { type: 'image/jpeg' })
    await liveAligner.saveCheckin({
      id: null,
      takenOn: '2026-12-14',
      note: 'Week 11',
      newPhotos: { front: photo },
    })
    const form = actions.saveCheckin.mock.calls[0]?.[0] as FormData
    expect(form.get('id')).toBe('')
    expect(form.get('takenOn')).toBe('2026-12-14')
    expect(form.get('note')).toBe('Week 11')
    expect(form.get('photo-front')).toBeInstanceOf(Blob)
    expect(form.get('photo-left')).toBeNull()
  })
})

describe('toCheckinForm', () => {
  it('keeps the id of a check-in being changed', async () => {
    const form = await toCheckinForm({ id: 'c1', takenOn: '2026-12-14', note: '', newPhotos: {} })
    expect(form.get('id')).toBe('c1')
  })
})

describe('shrinkPhoto', () => {
  it('keeps the photo as it was when the browser cannot redraw it', async () => {
    const photo = new Blob(['not an image'], { type: 'image/jpeg' })
    expect(await shrinkPhoto(photo)).toBe(photo)
  })
})
