// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import {
  chooseCoverAction,
  decidePlacesAction,
  editPlaceAction,
  getPinsOverviewAction,
  getStillsAction,
  addOwnPhotoAction,
  saveSettingsAction,
} from './pins.actions'
import { createMockPinsContainer } from './pins.container'
import { openPins } from './pins.queries'

vi.mock('./pins.queries', () => ({ openPins: vi.fn() }))

beforeEach(() => {
  const value = createMockPinsContainer('sample', new Date('2027-06-15T04:00:00Z'))
  vi.mocked(openPins).mockResolvedValue({ ok: true, value })
})

it('reads, decides, edits and saves settings for the person signed in', async () => {
  const overview = await getPinsOverviewAction()
  if (!overview.ok) throw new Error(overview.error)
  const waiting = overview.value.places.find(({ status }) => status === 'waiting')!
  const { id, version } = waiting
  const decided = await decidePlacesAction({ status: 'approved', places: [{ id, version }] })
  expect(decided).toMatchObject({ value: { places: [{ status: 'approved' }] } })
  const stills = await getStillsAction(id)
  if (!stills.ok) throw new Error(stills.error)
  expect(stills.value).toHaveLength(3)
  expect(await chooseCoverAction({ placeId: id, stillId: stills.value[2]!.id })).toMatchObject({
    value: { coverStillId: stills.value[2]!.id },
  })
  expect(await saveSettingsAction({ country: 'KR' })).toMatchObject({ value: { country: 'KR' } })
})

it('refuses what does not fit', async () => {
  const refused = { ok: false, error: 'invalid-input' }
  expect(await getStillsAction('x')).toEqual(refused)
  expect(await editPlaceAction({} as never)).toEqual(refused)
  expect(await addOwnPhotoAction({} as never)).toEqual(refused)
})

it('does nothing for someone signed out', async () => {
  vi.mocked(openPins).mockResolvedValue({ ok: false, error: 'signed-out' })
  expect(await getPinsOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
})
