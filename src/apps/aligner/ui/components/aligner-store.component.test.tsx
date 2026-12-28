import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { alignerChanges } from '../../server/aligner.container'
import {
  useAlignerPhotoUrls,
  useAlignerStore,
  type AlignerView,
} from '../hooks/use-aligner-store.hook'
import {
  AlignerStore,
  liveAligner,
  readSavedView,
  shrinkPhoto,
  toCheckinForm,
  VIEW_STORAGE_KEY,
} from './aligner-store.component'

const EMPTY_OVERVIEW = { treatment: null, breaks: [], trayChanges: [], checkins: [] }

const TREATMENT = {
  id: 't1',
  wearerId: 'u1',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

/** What the layout reads on the server for a wearer with a treatment and nobody else's. */
const START = { own: { ...EMPTY_OVERVIEW, treatment: TREATMENT }, shared: null }

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

// The server actions stand in for the database; each test says what they answer.
const actions = vi.hoisted(() => ({
  getOverview: vi.fn(),
  getSharedOverview: vi.fn(),
  getPhotoUrls: vi.fn(),
  keepTrayLonger: vi.fn(),
  saveCheckin: vi.fn(),
  compareCheckins: vi.fn(),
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

/** Sample check-in ids; the other wearer's sample puts `mock-other-` in front of each. */
const AskProbe = ({ idPrefix = '' }: { idPrefix?: string }) => {
  const { ask } = useAlignerStore()
  const [said, setSaid] = useState('')
  const compare = (firstId: string, secondId: string) =>
    ask((app) => app.compareCheckins({ firstId, secondId, fresh: false })).then((result) =>
      setSaid(result ? result.reading.overall : 'nothing'),
    )
  return (
    <>
      <p>Said {said}</p>
      <button
        type="button"
        onClick={() => compare(`${idPrefix}mock-checkin-1`, `${idPrefix}mock-checkin-8`)}
      >
        Compare
      </button>
      <button type="button" onClick={() => compare('mock-checkin-1', 'missing')}>
        Compare missing
      </button>
    </>
  )
}

const renderStore = (start: 'live' | 'sample' | 'empty' | 'shared', view?: AlignerView) =>
  render(
    <AlignerStore start={start} view={view}>
      <Probe />
    </AlignerStore>,
  )

const ViewProbe = () => {
  const { data, isReadOnly, shared, view, setView, hasOwnTreatment } = useAlignerStore()
  return (
    <>
      <p>View {view}</p>
      <p>{hasOwnTreatment ? 'Has own' : 'Has none'}</p>
      <p>Wearer {data.treatment?.wearerId ?? 'nobody'}</p>
      <p>{isReadOnly ? 'Read only' : 'Can change'}</p>
      <p>Shared {shared ? (shared.wearerName ?? 'unnamed') : 'none'}</p>
      <p>{data.treatment ? `Tray ${data.treatment.currentTray}` : 'No treatment'}</p>
      <button type="button" onClick={() => setView('shared')}>
        View theirs
      </button>
      <button type="button" onClick={() => setView('choose')}>
        Back to choice
      </button>
      <button type="button" onClick={() => setView('own')}>
        View mine
      </button>
    </>
  )
}

const renderViews = (start: 'live' | 'sample' | 'shared' | 'both', view?: AlignerView) =>
  render(
    <AlignerStore start={start} view={view}>
      <ViewProbe />
      <Probe />
    </AlignerStore>,
  )

beforeEach(() => {
  toast.mockClear()
  toast.error.mockClear()
  Object.values(actions).forEach((action) => action.mockReset())
  actions.getSharedOverview.mockResolvedValue(null)
  window.localStorage.clear()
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
    expect(await screen.findByText('Extra days 7')).toBeInTheDocument()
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

/** Keeps the tray longer the way the Progress screen does: shown first, saved behind. */
const QuickProbe = () => {
  const { data, run } = useAlignerStore()
  return (
    <>
      <p>{data.treatment ? `Extra days ${data.treatment.extraDays}` : 'No treatment'}</p>
      <button
        type="button"
        onClick={() =>
          run((app) => app.keepTrayLonger(), undefined, alignerChanges.keepTrayLonger())
        }
      >
        Keep longer
      </button>
    </>
  )
}

const PhotoProbe = ({ paths }: { paths: string[] }) => {
  const urls = useAlignerPhotoUrls(paths)
  const first = paths[0] === undefined ? undefined : urls[paths[0]]
  return <p>Photo {first?.split(',')[0] ?? 'none'}</p>
}

describe('starting from what the server read', () => {
  it('starts ready with initial data and makes no load call', () => {
    render(
      <AlignerStore start="live" initial={START}>
        <ViewProbe />
      </AlignerStore>,
    )
    expect(screen.getByText('Tray 10')).toBeInTheDocument()
    expect(screen.getByText('View own')).toBeInTheDocument()
    expect(actions.getOverview).not.toHaveBeenCalled()
    expect(actions.getSharedOverview).not.toHaveBeenCalled()
  })

  it('opens on the choice when the server read no treatment of yours but theirs', () => {
    const shared = { wearerName: 'Alex', overview: START.own }
    render(
      <AlignerStore start="live" initial={{ own: EMPTY_OVERVIEW, shared }}>
        <ViewProbe />
      </AlignerStore>,
    )
    expect(screen.getByText('View choose')).toBeInTheDocument()
    expect(screen.getByText('Shared Alex')).toBeInTheDocument()
  })

  it('loads from the browser when initial is null', async () => {
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    render(
      <AlignerStore start="live" initial={null}>
        <Probe />
      </AlignerStore>,
    )
    expect(await screen.findByText('No treatment')).toBeInTheDocument()
    expect(actions.getOverview).toHaveBeenCalledOnce()
  })
})

describe('changes', () => {
  it('shows the change before the server answers, and reads nothing again', async () => {
    let answer: (value: unknown) => void = () => {}
    actions.keepTrayLonger.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    render(
      <AlignerStore start="live" initial={START}>
        <QuickProbe />
      </AlignerStore>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Keep longer' }))
    expect(await screen.findByText('Extra days 7')).toBeInTheDocument()
    answer({ ok: true, value: { ...TREATMENT, extraDays: 7 } })
    await vi.waitFor(() => expect(actions.keepTrayLonger).toHaveBeenCalledOnce())
    expect(await screen.findByText('Extra days 7')).toBeInTheDocument()
    expect(actions.getOverview).not.toHaveBeenCalled()
  })

  it('puts the saved state back and shows the toast when the server refuses', async () => {
    actions.keepTrayLonger.mockResolvedValue({ ok: false, error: 'invalid-input' })
    render(
      <AlignerStore start="live" initial={START}>
        <QuickProbe />
      </AlignerStore>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Keep longer' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Something in that entry does not look right.'),
    )
    expect(await screen.findByText('Extra days 0')).toBeInTheDocument()
  })

  it('puts the saved state back when the server cannot be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    actions.keepTrayLonger.mockRejectedValue(new Error('offline'))
    render(
      <AlignerStore start="live" initial={START}>
        <QuickProbe />
      </AlignerStore>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Keep longer' }))
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(await screen.findByText('Extra days 0')).toBeInTheDocument()
  })
})

describe('photo addresses', () => {
  it('opening Today signs no photos', () => {
    render(
      <AlignerStore start="live" initial={START}>
        <Probe />
      </AlignerStore>,
    )
    expect(actions.getPhotoUrls).not.toHaveBeenCalled()
  })

  it('signs the photos a screen shows, once', async () => {
    actions.getPhotoUrls.mockResolvedValue({ 'a.jpg': 'https://signed/a' })
    const { rerender } = render(
      <AlignerStore start="live" initial={START}>
        <PhotoProbe paths={['a.jpg']} />
      </AlignerStore>,
    )
    expect(await screen.findByText('Photo https://signed/a')).toBeInTheDocument()
    rerender(
      <AlignerStore start="live" initial={START}>
        <PhotoProbe paths={['a.jpg']} />
      </AlignerStore>,
    )
    expect(actions.getPhotoUrls).toHaveBeenCalledOnce()
    expect(actions.getPhotoUrls).toHaveBeenCalledWith(['a.jpg'])
  })

  it('asks for nothing when there are no photos to show', () => {
    render(
      <AlignerStore start="live" initial={START}>
        <PhotoProbe paths={[]} />
      </AlignerStore>,
    )
    expect(actions.getPhotoUrls).not.toHaveBeenCalled()
    expect(screen.getByText('Photo none')).toBeInTheDocument()
  })

  it('shows no photo and says so when signing fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    actions.getPhotoUrls.mockRejectedValue(new Error('offline'))
    render(
      <AlignerStore start="live" initial={START}>
        <PhotoProbe paths={['a.jpg']} />
      </AlignerStore>,
    )
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.getByText('Photo none')).toBeInTheDocument()
  })

  it('signs the sample photos in the browser', async () => {
    render(
      <AlignerStore start="sample">
        <PhotoProbe paths={['mock/week-1-front.jpg']} />
      </AlignerStore>,
    )
    expect(await screen.findByText('Photo data:image/svg+xml')).toBeInTheDocument()
    expect(actions.getPhotoUrls).not.toHaveBeenCalled()
  })
})

describe("viewing someone else's treatment", () => {
  it('starts on the choice when you have no treatment and someone else has one', async () => {
    renderViews('shared')
    expect(await screen.findByText('View choose')).toBeInTheDocument()
    expect(screen.getByText('Shared Alex')).toBeInTheDocument()
    expect(screen.getAllByText('No treatment')).toHaveLength(2)
    expect(screen.getByText('Can change')).toBeInTheDocument()
  })

  it('shows their treatment read only once you choose to view it, and remembers that', async () => {
    renderViews('shared')
    fireEvent.click(await screen.findByRole('button', { name: 'View theirs' }))
    expect(await screen.findByText('Read only')).toBeInTheDocument()
    expect(screen.getAllByText('Tray 10').length).toBeGreaterThan(0)
    expect(window.localStorage.getItem(VIEW_STORAGE_KEY)).toBe('shared')
    fireEvent.click(screen.getByRole('button', { name: 'Back to choice' }))
    expect(await screen.findByText('Can change')).toBeInTheDocument()
    expect(window.localStorage.getItem(VIEW_STORAGE_KEY)).toBeNull()
  })

  it('refuses every change while viewing, and says why', async () => {
    renderStore('shared', 'shared')
    fireEvent.click(await screen.findByRole('button', { name: 'Keep longer' }))
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'This is view only, so nothing here can be changed.',
      ),
    )
    expect(screen.getByText('Extra days 0')).toBeInTheDocument()
  })

  it('opens on their progress when you chose it last time', async () => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, 'shared')
    renderViews('shared')
    expect(await screen.findByText('Read only')).toBeInTheDocument()
  })

  it('opens on your own treatment when you have one, even if you viewed theirs last time', async () => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, 'shared')
    renderViews('both')
    expect(await screen.findByText('View own')).toBeInTheDocument()
    expect(screen.getByText('Can change')).toBeInTheDocument()
    expect(screen.getByText('Has own')).toBeInTheDocument()
    expect(screen.getByText('Wearer mock-wearer')).toBeInTheDocument()
    expect(screen.getByText('Shared Alex')).toBeInTheDocument()
  })

  it('switches to theirs read only while you have your own, and back', async () => {
    renderViews('both')
    fireEvent.click(await screen.findByRole('button', { name: 'View theirs' }))
    expect(await screen.findByText('Read only')).toBeInTheDocument()
    expect(screen.getByText('Wearer mock-other-wearer')).toBeInTheDocument()
    expect(screen.getByText('Has own')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View mine' }))
    expect(await screen.findByText('Wearer mock-wearer')).toBeInTheDocument()
    expect(screen.getByText('Can change')).toBeInTheDocument()
  })

  it('reads theirs through the server actions whether or not you have your own', async () => {
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    renderViews('live')
    expect(await screen.findByText('Shared none')).toBeInTheDocument()
    expect(actions.getSharedOverview).toHaveBeenCalledOnce()
  })

  it('keeps your own treatment working when theirs fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderViews('sample')
    expect(await screen.findByText('View own')).toBeInTheDocument()
    expect(screen.getByText('Shared none')).toBeInTheDocument()
  })

  it('still lets you set up your own when theirs fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    actions.getSharedOverview.mockRejectedValue(new Error('offline'))
    renderViews('live')
    expect(await screen.findByText('Shared none')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('readSavedView', () => {
  it('opens on the choice unless viewing was chosen on this phone', () => {
    expect(readSavedView()).toBe('choose')
    window.localStorage.setItem(VIEW_STORAGE_KEY, 'shared')
    expect(readSavedView()).toBe('shared')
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

describe('ask', () => {
  it("runs while viewing someone else's treatment and gives back the answer", async () => {
    render(
      <AlignerStore start="shared" view="shared">
        <AskProbe idPrefix="mock-other-" />
      </AlignerStore>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Compare' }))
    expect(await screen.findByText('Said more-aligned')).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('explains a failure in plain words and gives nothing back', async () => {
    render(
      <AlignerStore start="sample">
        <AskProbe />
      </AlignerStore>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Compare missing' }))
    expect(await screen.findByText('Said nothing')).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.')
  })

  it('says so when it cannot reach the server', async () => {
    actions.getOverview.mockResolvedValue(EMPTY_OVERVIEW)
    actions.compareCheckins.mockRejectedValue(new Error('offline'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <AlignerStore start="live">
        <AskProbe />
      </AlignerStore>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Compare' }))
    expect(await screen.findByText('Said nothing')).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalledWith(
      'Could not reach the database. Check your connection and try again.',
    )
  })
})
