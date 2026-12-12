import { createContext, useContext, type Dispatch } from 'react'
import { PHOTO_ANGLES } from '../../domain/aligner.constants'
import type { OutBreak, OutBreakTimes } from '../../domain/aligner-out-break.entity'
import { findOpenBreak } from '../../domain/aligner-out-break.entity'
import type { PhotoAngle, PhotoCheckin } from '../../domain/aligner-photo-checkin.entity'
import {
  changeTotalTrays,
  keepTrayLonger,
  startNextTray,
  type Treatment,
  type TreatmentSettings,
} from '../../domain/aligner-treatment.entity'

/** Everything the screens show. Held in the browser for now, starting from mock data. */
export type AlignerData = {
  treatment: Treatment | null
  breaks: OutBreak[]
  checkins: PhotoCheckin[]
  /** Storage path → address the photo can be shown from. */
  photoUrls: Record<string, string>
}

export type CheckinDraft = {
  id: string | null
  takenOn: string
  note: string | null
  /** Newly picked photos, as addresses the browser can show. */
  newPhotos: Partial<Record<PhotoAngle, string>>
}

export type AlignerAction =
  | { type: 'replaceAll'; data: AlignerData }
  | { type: 'startTreatment'; settings: TreatmentSettings }
  | { type: 'saveSettings'; settings: TreatmentSettings }
  | { type: 'toggleOut'; now: Date }
  | { type: 'saveBreak'; id: string | null; times: OutBreakTimes }
  | { type: 'deleteBreak'; id: string }
  | { type: 'keepTrayLonger' }
  | { type: 'startNextTray'; now: Date }
  | { type: 'changeTotalTrays'; by: number }
  | { type: 'saveCheckin'; draft: CheckinDraft }
  | { type: 'deleteCheckin'; id: string }

const newId = () => crypto.randomUUID()

const withTreatment = (
  data: AlignerData,
  change: (treatment: Treatment) => Treatment,
): AlignerData => (data.treatment ? { ...data, treatment: change(data.treatment) } : data)

const toggleOut = (data: AlignerData, now: Date): AlignerData => {
  if (!data.treatment) return data
  const open = findOpenBreak(data.breaks)
  const breaks = open
    ? data.breaks.map((item) => (item === open ? { ...item, endedAt: now } : item))
    : [
        ...data.breaks,
        { id: newId(), treatmentId: data.treatment.id, startedAt: now, endedAt: null },
      ]
  return { ...data, breaks }
}

const saveBreak = (data: AlignerData, id: string | null, times: OutBreakTimes): AlignerData => {
  if (!data.treatment) return data
  const breaks = id
    ? data.breaks.map((item) => (item.id === id ? { ...item, ...times } : item))
    : [...data.breaks, { id: newId(), treatmentId: data.treatment.id, ...times }]
  return { ...data, breaks }
}

const saveCheckin = (data: AlignerData, draft: CheckinDraft): AlignerData => {
  if (!data.treatment) return data
  const id = draft.id ?? newId()
  const photoUrls = { ...data.photoUrls }
  const existing = data.checkins.find((checkin) => checkin.id === id)
  const photos = Object.fromEntries(
    PHOTO_ANGLES.map((angle) => {
      const picked = draft.newPhotos[angle]
      if (!picked) return [angle, existing?.photos[angle] ?? null]
      const path = `local/${id}-${angle}-${newId()}.jpg`
      photoUrls[path] = picked
      return [angle, path]
    }),
  ) as PhotoCheckin['photos']
  const checkin: PhotoCheckin = {
    id,
    treatmentId: data.treatment.id,
    takenOn: existing?.takenOn ?? draft.takenOn,
    note: draft.note,
    photos,
  }
  const others = data.checkins.filter((item) => item.id !== id)
  const checkins = [...others, checkin].sort((a, b) => b.takenOn.localeCompare(a.takenOn))
  return { ...data, checkins, photoUrls }
}

/** Deletes only hide rows here; the database version sets is_deleted (ADR-0003). */
export const alignerReducer = (data: AlignerData, action: AlignerAction): AlignerData => {
  switch (action.type) {
    case 'replaceAll':
      return action.data
    case 'startTreatment':
      return {
        ...data,
        treatment: { id: newId(), wearerId: 'me', ...action.settings },
      }
    case 'saveSettings':
      return withTreatment(data, (treatment) => ({ ...treatment, ...action.settings }))
    case 'toggleOut':
      return toggleOut(data, action.now)
    case 'saveBreak':
      return saveBreak(data, action.id, action.times)
    case 'deleteBreak':
      return { ...data, breaks: data.breaks.filter((item) => item.id !== action.id) }
    case 'keepTrayLonger':
      return withTreatment(data, keepTrayLonger)
    case 'startNextTray':
      return withTreatment(data, (treatment) => startNextTray(treatment, action.now))
    case 'changeTotalTrays':
      return withTreatment(data, (treatment) => changeTotalTrays(treatment, action.by))
    case 'saveCheckin':
      return saveCheckin(data, action.draft)
    case 'deleteCheckin':
      return { ...data, checkins: data.checkins.filter((item) => item.id !== action.id) }
  }
}

type AlignerStore = { data: AlignerData; dispatch: Dispatch<AlignerAction> }

export const AlignerStoreContext = createContext<AlignerStore | null>(null)

export const useAlignerStore = () => {
  const store = useContext(AlignerStoreContext)
  if (!store) throw new Error('useAlignerStore needs <AlignerShell> around it')
  return store
}

/** For screens that only show once a treatment exists; the shell shows setup otherwise. */
export const useAlignerTreatment = () => {
  const { data, dispatch } = useAlignerStore()
  if (!data.treatment) throw new Error('No treatment yet; the shell shows setup instead')
  return { ...data, treatment: data.treatment, dispatch }
}
