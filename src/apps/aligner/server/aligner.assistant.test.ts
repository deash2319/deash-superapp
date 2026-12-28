import { describe, expect, it, vi } from 'vitest'
import type { AlignerOverview } from '../application/aligner-get-overview.use-case'
import {
  createAlignerAssistantSource,
  forBoth,
  inPhoneTime,
  summariseRecent,
  summariseToday,
} from './aligner.assistant'

// The assistant reads the asker's saved data; here the database answers with `overview`.
const queries = vi.hoisted(() => ({ getSignedInAligner: vi.fn() }))
vi.mock('./aligner.queries', () => queries)

const alignerAssistantSource = createAlignerAssistantSource({
  slug: 'aligner',
  name: 'Aligner Tracker',
})

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

const now = at(12, 20)

const overview: AlignerOverview = {
  treatment: {
    id: 't1',
    wearerId: 'w1',
    startedAt: at(1, 9),
    trayStartedAt: at(9, 9),
    totalTrays: 20,
    currentTray: 5,
    daysPerTray: 7,
    extraDays: 1,
    goalHours: 22,
  },
  breaks: [
    { id: 'b1', treatmentId: 't1', startedAt: at(12, 12), endedAt: at(12, 13) },
    { id: 'b2', treatmentId: 't1', startedAt: at(12, 19, 30), endedAt: null },
  ],
  trayChanges: [],
  checkins: [
    {
      id: 'c1',
      treatmentId: 't1',
      takenOn: '2026-12-08',
      note: 'Gap closing',
      photos: { left: 'a', front: null, right: null },
    },
  ],
}

const empty: AlignerOverview = {
  treatment: null,
  breaks: [],
  trayChanges: [],
  checkins: [],
}

describe('aligner assistant reads', () => {
  it('summarises today without ids or photos', () => {
    expect(summariseToday(overview, now)).toEqual({
      hasTreatment: true,
      trayInUse: 5,
      totalTrays: 20,
      dayOnThisTray: 4,
      plannedDaysOnThisTray: 8,
      nextTrayChangeOn: '2026-12-17',
      traysDone: 4,
      percentDone: 20,
      dailyGoalHours: 22,
      hoursWornToday: 18.5,
      hoursOutToday: 1.5,
      alignersOutNow: true,
      minutesOutSoFar: 30,
    })
  })

  it('summarises the last 7 days and the latest check-ins', () => {
    const recent = summariseRecent(overview, now)

    expect(recent.hasTreatment && recent.days).toHaveLength(7)
    expect(recent.hasTreatment && recent.days[0]).toMatchObject({
      date: '2026-12-12',
      isToday: true,
    })
    expect(recent.hasTreatment && recent.days[1]).toMatchObject({ hoursWorn: 24, metGoal: true })
    expect(recent.hasTreatment && recent.photoCheckins).toEqual({
      count: 1,
      latest: [{ takenOn: '2026-12-08', note: 'Gap closing' }],
    })
    expect(JSON.stringify(recent)).not.toContain('blob:')
  })

  it('leaves out days before the treatment started', () => {
    const early = summariseRecent(overview, at(3, 20))
    expect(early.hasTreatment && early.days.map((day) => day.date)).toEqual([
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ])
  })

  it('says when there is no treatment', () => {
    expect(summariseToday(empty, now)).toEqual({ hasTreatment: false })
    expect(summariseRecent(empty, now)).toEqual({ hasTreatment: false })
  })

  it('offers reads with unique ids under its own slug', () => {
    const ids = alignerAssistantSource.reads.map((read) => read.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id.startsWith('aligner.')).toBe(true)
  })

  it("labels the asker's treatment and the other person's with their name", () => {
    const breaks = (o: AlignerOverview) => ({ breaks: o.breaks.length })

    expect(
      forBoth({ own: overview, other: { wearerName: 'Ash', overview: empty } }, breaks),
    ).toEqual({
      asker: { breaks: 2 },
      otherPerson: { name: 'Ash', breaks: 0 },
    })
    expect(forBoth({ own: overview, other: null }, breaks)).toEqual({
      asker: { breaks: 2 },
      otherPerson: null,
    })
  })

  it("reads both people's saved data as the asker", async () => {
    queries.getSignedInAligner.mockResolvedValue({
      getOverview: async () => empty,
      getSharedOverview: async () => ({ wearerName: 'Ash', overview }),
    })
    const [today, recent] = alignerAssistantSource.reads
    expect(await today?.run({ now, timeZone: 'Asia/Singapore' })).toMatchObject({
      asker: { hasTreatment: false },
      otherPerson: { name: 'Ash', hasTreatment: true, trayInUse: 5 },
    })
    expect(await recent?.run({ now, timeZone: 'Asia/Singapore' })).toMatchObject({
      otherPerson: { name: 'Ash', photoCheckins: { count: 1 } },
    })
  })

  it("answers in the asker's day, not the server's", async () => {
    // 1:30 AM on 12 December in Singapore is still 11 December in UTC.
    const utc = (iso: string) => new Date(`${iso}Z`)
    const saved: AlignerOverview = {
      ...overview,
      treatment: overview.treatment && {
        ...overview.treatment,
        startedAt: utc('2026-12-01T01:00:00'),
        trayStartedAt: utc('2026-12-08T17:30:00'),
      },
      breaks: [
        // 9 to 10 PM on the 11th, then 12:30 to 1 AM on the 12th.
        {
          id: 'b1',
          treatmentId: 't1',
          startedAt: utc('2026-12-11T13:00:00'),
          endedAt: utc('2026-12-11T14:00:00'),
        },
        {
          id: 'b2',
          treatmentId: 't1',
          startedAt: utc('2026-12-11T16:30:00'),
          endedAt: utc('2026-12-11T17:00:00'),
        },
      ],
    }
    const context = { now: utc('2026-12-11T17:30:00'), timeZone: 'Asia/Singapore' }
    const phone = inPhoneTime(saved, context)

    expect(phone.now).toEqual(at(12, 1, 30))
    expect(summariseToday(phone.overview, phone.now)).toMatchObject({
      dayOnThisTray: 4,
      hoursWornToday: 1,
      hoursOutToday: 0.5,
    })
    const recent = summariseRecent(phone.overview, phone.now)
    expect(recent.hasTreatment && recent.days.slice(0, 2)).toMatchObject([
      { date: '2026-12-12', isToday: true },
      { date: '2026-12-11', hoursWorn: 23 },
    ])
  })
})
