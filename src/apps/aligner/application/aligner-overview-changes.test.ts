import { describe, expect, it } from 'vitest'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { EMPTY_OVERVIEW, type AlignerOverview } from './aligner-get-overview.use-case'
import { alignerChanges, PENDING_ID } from './aligner-overview-changes'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const now = new Date(2026, 11, 12, 21)

const closed: OutBreak = {
  id: 'b1',
  treatmentId: 't1',
  startedAt: new Date(2026, 11, 12, 8),
  endedAt: new Date(2026, 11, 12, 9),
}

const checkin = (id: string, takenOn: string): PhotoCheckin => ({
  id,
  treatmentId: 't1',
  takenOn,
  note: null,
  photos: { left: null, front: `${id}.jpg`, right: null },
})

const data: AlignerOverview = {
  treatment,
  breaks: [closed],
  trayChanges: [{ id: 'x1', treatmentId: 't1', tray: 10, startedAt: treatment.trayStartedAt }],
  checkins: [checkin('c2', '2026-12-08'), checkin('c1', '2026-12-01')],
}

describe('alignerChanges.toggleAligners', () => {
  it('shows a new break straight away when the aligners are in', () => {
    const shown = alignerChanges.toggleAligners(now).preview(data)
    expect(shown.breaks).toEqual([
      closed,
      { id: PENDING_ID, treatmentId: 't1', startedAt: now, endedAt: null },
    ])
  })

  it('shows the open break ended straight away when the aligners are out', () => {
    const open = { ...closed, id: 'b2', endedAt: null }
    const shown = alignerChanges.toggleAligners(now).preview({ ...data, breaks: [closed, open] })
    expect(shown.breaks).toEqual([closed, { ...open, endedAt: now }])
  })

  it('shows nothing new before setup', () => {
    expect(alignerChanges.toggleAligners(now).preview(EMPTY_OVERVIEW)).toEqual(EMPTY_OVERVIEW)
  })

  it("puts the server's break in place of an old copy, or adds it", () => {
    const saved = { ...closed, endedAt: now }
    expect(alignerChanges.toggleAligners(now).apply(data, saved).breaks).toEqual([saved])
    const added = { ...closed, id: 'b3' }
    expect(alignerChanges.toggleAligners(now).apply(data, added).breaks).toEqual([closed, added])
  })
})

describe('alignerChanges for the treatment', () => {
  it('shows a week more on the tray straight away', () => {
    expect(alignerChanges.keepTrayLonger().preview(data).treatment?.extraDays).toBe(7)
  })

  it('shows the total changed straight away, never below the tray in use', () => {
    expect(alignerChanges.changeTotalTrays(2).preview(data).treatment?.totalTrays).toBe(25)
    expect(alignerChanges.changeTotalTrays(-20).preview(data).treatment?.totalTrays).toBe(10)
  })

  it('shows the settings straight away', () => {
    const settings = { ...treatment, goalHours: 20 }
    expect(alignerChanges.updateTreatment(settings).preview(data).treatment?.goalHours).toBe(20)
  })

  it('keeps the treatment the server saved', () => {
    const saved = { ...treatment, extraDays: 7 }
    expect(alignerChanges.keepTrayLonger().apply(data, saved).treatment).toEqual(saved)
  })
})

describe('alignerChanges.startNextTray', () => {
  it('shows the next tray straight away', () => {
    expect(alignerChanges.startNextTray(now).preview(data).treatment?.currentTray).toBe(11)
  })

  it("adds the server's tray change to the history", () => {
    const next = { ...treatment, currentTray: 11, trayStartedAt: now }
    const trayChange = { id: 'x2', treatmentId: 't1', tray: 11, startedAt: now }
    const after = alignerChanges.startNextTray(now).apply(data, { treatment: next, trayChange })
    expect(after.treatment).toEqual(next)
    expect(after.trayChanges.map((change) => change.id)).toEqual(['x1', 'x2'])
  })

  it('adds nothing to the history on the last tray', () => {
    const after = alignerChanges.startNextTray(now).apply(data, { treatment, trayChange: null })
    expect(after.trayChanges).toEqual(data.trayChanges)
  })
})

describe('alignerChanges for breaks entered by hand', () => {
  it('shows a corrected break straight away', () => {
    const times = { startedAt: now, endedAt: new Date(2026, 11, 12, 22) }
    const shown = alignerChanges.saveOutBreak({ id: 'b1', times }).preview(data)
    expect(shown.breaks).toEqual([{ ...closed, ...times }])
  })

  it('shows a missed break straight away', () => {
    const times = { startedAt: now, endedAt: new Date(2026, 11, 12, 22) }
    const shown = alignerChanges.saveOutBreak({ id: null, times }).preview(data)
    expect(shown.breaks).toEqual([closed, { id: PENDING_ID, treatmentId: 't1', ...times }])
  })

  it('takes a deleted break away straight away and keeps it away', () => {
    const remove = alignerChanges.deleteOutBreak('b1')
    expect(remove.preview(data).breaks).toEqual([])
    expect(remove.apply(data, undefined).breaks).toEqual([])
  })
})

describe('alignerChanges for photo check-ins', () => {
  it('adds a saved check-in, keeping the newest first', () => {
    const after = alignerChanges.saveCheckin().apply(data, checkin('c3', '2026-12-15'))
    expect(after.checkins.map((item) => item.id)).toEqual(['c3', 'c2', 'c1'])
  })

  it('puts a changed check-in in place of the old one', () => {
    const changed = { ...checkin('c1', '2026-12-01'), note: 'Gap closing' }
    const after = alignerChanges.saveCheckin().apply(data, changed)
    expect(after.checkins.map((item) => item.note)).toEqual([null, 'Gap closing'])
  })

  it('takes a deleted check-in away straight away and keeps it away', () => {
    const remove = alignerChanges.deleteCheckin('c2')
    expect(remove.preview(data).checkins.map((item) => item.id)).toEqual(['c1'])
    expect(remove.apply(data, undefined).checkins.map((item) => item.id)).toEqual(['c1'])
  })
})
