import { describe, expect, it } from 'vitest'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import {
  fromStoragePath,
  softDeleteColumns,
  toOutBreak,
  toOutBreakRow,
  toPhotoCheckin,
  toPhotoCheckinRow,
  toPhotoComparison,
  toPhotoComparisonRow,
  toStoragePath,
  toTrayChange,
  toTrayChangeRow,
  toTreatment,
  toTreatmentRow,
} from './aligner.mappers'

const HOUSEHOLD = 'h1'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: new Date('2026-10-01T01:00:00.000Z'),
  trayStartedAt: new Date('2026-12-09T13:00:00.000Z'),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 1,
  goalHours: 21.5,
}

describe('treatment mapping', () => {
  it('round-trips a treatment through its row', () => {
    const row = toTreatmentRow(treatment, HOUSEHOLD)
    expect(row).toMatchObject({ household_id: HOUSEHOLD, wearer_id: 'w1', goal_hours: 21.5 })
    expect(toTreatment(row)).toEqual(treatment)
  })

  it('reads goal hours that arrive as text', () => {
    const row = { ...toTreatmentRow(treatment, HOUSEHOLD), goal_hours: '22.0' }
    expect(toTreatment(row).goalHours).toBe(22)
  })

  it('throws on a row with a missing column', () => {
    expect(() => toTreatment({ id: 't1' })).toThrow()
  })
})

describe('tray change mapping', () => {
  it('round-trips a tray change through its row', () => {
    const change: TrayChange = {
      id: 'c1',
      treatmentId: 't1',
      tray: 2,
      startedAt: new Date('2026-12-14T04:40:00.000Z'),
    }
    const row = toTrayChangeRow(change, HOUSEHOLD)
    expect(row).toEqual({
      id: 'c1',
      household_id: HOUSEHOLD,
      treatment_id: 't1',
      tray: 2,
      started_at: '2026-12-14T04:40:00.000Z',
    })
    expect(toTrayChange(row)).toEqual(change)
  })

  it('throws on a row with a missing column', () => {
    expect(() => toTrayChange({ id: 'c1' })).toThrow()
  })
})

describe('out break mapping', () => {
  it('round-trips a finished break', () => {
    const outBreak: OutBreak = {
      id: 'b1',
      treatmentId: 't1',
      startedAt: new Date('2026-12-14T04:00:00.000Z'),
      endedAt: new Date('2026-12-14T04:30:00.000Z'),
    }
    const row = toOutBreakRow(outBreak, HOUSEHOLD)
    expect(row).toMatchObject({ household_id: HOUSEHOLD, ended_at: '2026-12-14T04:30:00.000Z' })
    expect(toOutBreak(row)).toEqual(outBreak)
  })

  it('keeps a break that is still open open', () => {
    const outBreak: OutBreak = {
      id: 'b2',
      treatmentId: 't1',
      startedAt: new Date('2026-12-14T04:00:00.000Z'),
      endedAt: null,
    }
    const row = toOutBreakRow(outBreak, HOUSEHOLD)
    expect(row.ended_at).toBeNull()
    expect(toOutBreak(row)).toEqual(outBreak)
  })
})

describe('photo check-in mapping', () => {
  const checkin: PhotoCheckin = {
    id: 'c1',
    treatmentId: 't1',
    takenOn: '2026-12-13',
    note: 'Gap closing',
    photos: { left: 't1/c1/left-x.jpg', front: null, right: 't1/c1/right-y.jpg' },
  }

  it('stores photo paths inside the household folder and reads them back without it', () => {
    const row = toPhotoCheckinRow(checkin, HOUSEHOLD)
    expect(row).toMatchObject({
      left_path: 'h1/t1/c1/left-x.jpg',
      front_path: null,
      right_path: 'h1/t1/c1/right-y.jpg',
    })
    expect(toPhotoCheckin(row, HOUSEHOLD)).toEqual(checkin)
  })
})

describe('storage paths', () => {
  it('adds and removes the household folder', () => {
    expect(toStoragePath('h1', 'a/b.jpg')).toBe('h1/a/b.jpg')
    expect(fromStoragePath('h1', 'h1/a/b.jpg')).toBe('a/b.jpg')
  })

  it('leaves a path from another folder as it is', () => {
    expect(fromStoragePath('h1', 'h2/a/b.jpg')).toBe('h2/a/b.jpg')
  })
})

describe('softDeleteColumns', () => {
  it('marks the row deleted with who and when', () => {
    expect(softDeleteColumns('u1', new Date('2026-12-14T00:00:00.000Z'))).toEqual({
      is_deleted: true,
      deleted_at: '2026-12-14T00:00:00.000Z',
      deleted_by: 'u1',
    })
  })
})

describe('photo comparison mapping', () => {
  const comparison = {
    id: 'p1',
    treatmentId: 't1',
    earlierCheckinId: 'c1',
    laterCheckinId: 'c2',
    reading: {
      summary: 'Straighter.',
      overall: 'more-aligned' as const,
      alignment: ['Upper front gap closing'],
      angles: [{ angle: 'front' as const, clarity: 'clear' as const, changes: ['Gap closed'] }],
      photoNotes: ['Darker later'],
    },
    createdAt: new Date('2026-12-14T04:00:00.000Z'),
  }

  it('round-trips a comparison through its row', () => {
    expect(toPhotoComparison(toPhotoComparisonRow(comparison, 'h1'))).toEqual(comparison)
  })

  it('reads a reading saved before the alignment points as having none', () => {
    const older: Record<string, unknown> = { ...comparison.reading }
    delete older.alignment
    const row = { ...toPhotoComparisonRow(comparison, 'h1'), reading: older }
    expect(toPhotoComparison(row).reading.alignment).toEqual([])
  })

  it('throws on a saved reading that is not the right shape', () => {
    const row = { ...toPhotoComparisonRow(comparison, 'h1'), reading: { summary: '' } }
    expect(() => toPhotoComparison(row)).toThrow()
  })
})
