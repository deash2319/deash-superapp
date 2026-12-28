import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import { getSignedInAligner, loadAlignerStart } from './aligner.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedOut = { ok: false, error: 'signed-out' } as const
const noHousehold = { ok: false, error: 'no-household' } as const
const signedInAs = (client: unknown) =>
  ({ ok: true, value: { userId: 'u1', householdId: 'h1', client } }) as const

beforeEach(() => {
  viewer.getViewer.mockReset()
})

describe('getSignedInAligner', () => {
  it('refuses when nobody is signed in', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    await expect(getSignedInAligner()).rejects.toThrow('aligner: not signed in')
  })

  it('refuses someone who is in no household', async () => {
    viewer.getViewer.mockResolvedValue(noHousehold)
    await expect(getSignedInAligner()).rejects.toThrow('aligner: not in a household')
  })

  it("reads the signed-in wearer's treatment in their household, with no household lookup", async () => {
    const fake = createSupabaseFake({ 'aligner.treatments': { data: null } })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    const app = await getSignedInAligner()
    expect(await app.getOverview()).toMatchObject({ treatment: null })
    const treatments = fake.queries.find((query) => query.table === 'treatments')
    expect(treatments?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(treatments?.calls).toContainEqual({ method: 'eq', args: ['wearer_id', 'u1'] })
    expect(fake.queries.map((query) => query.table)).not.toContain('household_members')
  })
})

const TREATMENT_ROW = {
  id: 't1',
  household_id: 'h1',
  wearer_id: 'u1',
  started_at: '2026-10-01T01:00:00.000Z',
  tray_started_at: '2026-12-09T13:00:00.000Z',
  total_trays: 23,
  current_tray: 10,
  days_per_tray: 7,
  extra_days: 0,
  goal_hours: 22,
}

describe('loadAlignerStart', () => {
  it("returns the first screen's data", async () => {
    const fake = createSupabaseFake({
      'aligner.treatments': (calls) =>
        calls.some((call) => call.method === 'neq') ? { data: null } : { data: TREATMENT_ROW },
      'aligner.out_breaks': { data: [] },
      'aligner.photo_checkins': { data: [] },
      'aligner.tray_changes': { data: [] },
    })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    const start = await loadAlignerStart()
    expect(start?.own.treatment?.currentTray).toBe(10)
    expect(start?.shared).toBeNull()
  })

  it('signs no photos and looks up no household', async () => {
    const fake = createSupabaseFake({ 'aligner.treatments': { data: null } })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    await loadAlignerStart()
    expect(fake.queries.map((query) => query.table)).not.toContain('household_members')
    expect(fake.storage).toEqual([])
  })

  it('is null for someone signed out or in no household, so the phone loads as before', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    expect(await loadAlignerStart()).toBeNull()
    viewer.getViewer.mockResolvedValue(noHousehold)
    expect(await loadAlignerStart()).toBeNull()
  })

  it("still opens your own when someone else's cannot be read", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fake = createSupabaseFake({
      'aligner.treatments': (calls) =>
        calls.some((call) => call.method === 'neq')
          ? { error: { message: 'boom' } }
          : { data: null },
    })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    expect(await loadAlignerStart()).toEqual({
      own: { treatment: null, breaks: [], trayChanges: [], checkins: [] },
      shared: null,
    })
  })
})
