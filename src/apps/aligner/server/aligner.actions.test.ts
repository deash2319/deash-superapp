import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  changeTotalTrays,
  compareCheckins,
  deleteCheckin,
  deleteOutBreak,
  getComparison,
  getOverview,
  getPhotoUrls,
  getSharedOverview,
  keepTrayLonger,
  saveCheckin,
  saveOutBreak,
  sendTestReminder,
  startNextTray,
  startTreatment,
  toggleAligners,
  updateTreatment,
} from './aligner.actions'

// Each action checks its input, then hands it to the use case of the signed-in person.
const app = vi.hoisted(() => ({
  getOverview: vi.fn(),
  getSharedOverview: vi.fn(),
  getPhotoUrls: vi.fn(),
  startTreatment: vi.fn(),
  updateTreatment: vi.fn(),
  toggleAligners: vi.fn(),
  saveOutBreak: vi.fn(),
  deleteOutBreak: vi.fn(),
  keepTrayLonger: vi.fn(),
  startNextTray: vi.fn(),
  changeTotalTrays: vi.fn(),
  saveCheckin: vi.fn(),
  deleteCheckin: vi.fn(),
  getComparison: vi.fn(),
  compareCheckins: vi.fn(),
}))
const queries = vi.hoisted(() => ({ getSignedInAligner: vi.fn() }))
vi.mock('./aligner.queries', () => queries)
const reminders = vi.hoisted(() => ({ sendAlignerTestReminder: vi.fn() }))
vi.mock('./aligner.reminders', () => reminders)

const ID = '7f9c1c3e-5f43-4f0b-9a7e-2a0d4b1c6e11'
const OK = { ok: true, value: 'done' }
const INVALID = { ok: false, error: 'invalid-input' }
const now = new Date('2026-12-14T08:00:00.000Z')
const settings = {
  startedAt: now,
  trayStartedAt: now,
  totalTrays: 23,
  currentTray: 1,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

beforeEach(() => {
  Object.values(app).forEach((useCase) => useCase.mockReset().mockResolvedValue(OK))
  queries.getSignedInAligner.mockReset().mockResolvedValue(app)
})

describe('Aligner server actions', () => {
  it('pass valid input to the matching use case', async () => {
    const entry = { id: null, times: { startedAt: now, endedAt: new Date(+now + 60_000) } }
    expect(await startTreatment(settings)).toEqual(OK)
    expect(await updateTreatment(settings)).toEqual(OK)
    expect(await toggleAligners(now)).toEqual(OK)
    expect(await saveOutBreak(entry)).toEqual(OK)
    expect(await deleteOutBreak(ID)).toEqual(OK)
    expect(await keepTrayLonger()).toEqual(OK)
    expect(await startNextTray(now)).toEqual(OK)
    expect(await changeTotalTrays(-1)).toEqual(OK)
    expect(await deleteCheckin(ID)).toEqual(OK)
    expect(await getOverview()).toEqual(OK)
    expect(app.toggleAligners).toHaveBeenCalledWith(now)
    expect(app.saveOutBreak).toHaveBeenCalledWith(entry)
    expect(app.changeTotalTrays).toHaveBeenCalledWith(-1)
  })

  it('turn away bad input before it reaches the database', async () => {
    expect(await toggleAligners('yesterday')).toEqual(INVALID)
    expect(await startTreatment({ ...settings, totalTrays: 'lots' })).toEqual(INVALID)
    expect(await saveOutBreak({ id: 'x', times: {} })).toEqual(INVALID)
    expect(await deleteOutBreak('not-a-uuid')).toEqual(INVALID)
    expect(await changeTotalTrays(1.5)).toEqual(INVALID)
    expect(queries.getSignedInAligner).not.toHaveBeenCalled()
  })

  it('refuse to run for someone who is not signed in', async () => {
    queries.getSignedInAligner.mockRejectedValue(new Error('aligner: not signed in'))
    await expect(keepTrayLonger()).rejects.toThrow('not signed in')
    await expect(toggleAligners(now)).rejects.toThrow('not signed in')
  })
})

describe('saveCheckin', () => {
  const form = (fields: Record<string, string | Blob>) => {
    const data = new FormData()
    Object.entries(fields).forEach(([key, value]) => data.set(key, value))
    return data
  }
  const photo = new Blob(['jpg'], { type: 'image/jpeg' })

  it('reads the form into a check-in draft', async () => {
    await saveCheckin(form({ id: '', takenOn: '2026-12-14', note: 'Hi', 'photo-front': photo }))
    expect(app.saveCheckin).toHaveBeenCalledWith({
      id: null,
      takenOn: '2026-12-14',
      note: 'Hi',
      newPhotos: { front: expect.any(Blob) },
    })
  })

  it('turns away a file that is not a photo, or one that is too big', async () => {
    const text = new Blob(['hello'], { type: 'text/plain' })
    const huge = new Blob([new Uint8Array(5 * 1024 * 1024)], { type: 'image/jpeg' })
    expect(await saveCheckin(form({ takenOn: '2026-12-14', 'photo-left': text }))).toEqual(INVALID)
    expect(await saveCheckin(form({ takenOn: '2026-12-14', 'photo-left': huge }))).toEqual(INVALID)
    expect(app.saveCheckin).not.toHaveBeenCalled()
  })
})

describe('sendTestReminder', () => {
  it("sends a test to the signed-in person's phones", async () => {
    reminders.sendAlignerTestReminder.mockResolvedValue(true)
    expect(await sendTestReminder()).toBe(true)
    expect(reminders.sendAlignerTestReminder).toHaveBeenCalledOnce()
  })
})

describe('getSharedOverview', () => {
  it("reads the other wearer's treatment as the signed-in person", async () => {
    expect(await getSharedOverview()).toEqual(OK)
    expect(queries.getSignedInAligner).toHaveBeenCalledOnce()
    expect(app.getSharedOverview).toHaveBeenCalledOnce()
  })
})

describe('getPhotoUrls', () => {
  it('signs the asked-for photos as the signed-in person', async () => {
    app.getPhotoUrls.mockResolvedValue({ 't1/c1/front.jpg': 'https://signed' })
    expect(await getPhotoUrls(['t1/c1/front.jpg'])).toEqual({ 't1/c1/front.jpg': 'https://signed' })
    expect(app.getPhotoUrls).toHaveBeenCalledWith(['t1/c1/front.jpg'])
  })

  it.each([
    ['not a list', 'p.jpg'],
    ['a path that climbs out of the folder', ['../other-household/p.jpg']],
    ['a path from the root', ['/p.jpg']],
    ['an empty path', ['']],
    ['too many photos', Array.from({ length: 301 }, (_, index) => `p${index}.jpg`)],
  ])('signs nothing for %s', async (_, paths) => {
    expect(await getPhotoUrls(paths)).toEqual({})
    expect(queries.getSignedInAligner).not.toHaveBeenCalled()
  })
})

describe('comparing two weeks', () => {
  it('compares two weeks by their ids only', async () => {
    const OTHER = '3b1f0b5a-2c8e-4d7a-9f61-0e5c2a7d4b90'
    expect(await compareCheckins({ firstId: ID, secondId: OTHER, fresh: true })).toEqual(OK)
    expect(app.compareCheckins).toHaveBeenCalledWith({ firstId: ID, secondId: OTHER, fresh: true })
    expect(await getComparison({ firstId: ID, secondId: OTHER })).toEqual(OK)
    expect(app.getComparison).toHaveBeenCalledWith({ firstId: ID, secondId: OTHER })
  })

  it('turns away a comparison of anything but two check-in ids', async () => {
    expect(await compareCheckins({ firstId: ID, secondId: 'nope', fresh: false })).toEqual(INVALID)
    expect(await compareCheckins({ firstId: ID, secondId: ID })).toEqual(INVALID)
    expect(await getComparison({ firstId: ID })).toEqual(INVALID)
    expect(app.compareCheckins).not.toHaveBeenCalled()
    expect(app.getComparison).not.toHaveBeenCalled()
  })
})
