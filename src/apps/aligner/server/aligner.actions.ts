'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import { PHOTO_ANGLES, type AlignerError } from '../domain/aligner.constants'
import type { PhotoAngle } from '../domain/aligner-photo-checkin.entity'
import type { AlignerContainer } from './aligner.container'
import { getSignedInAligner } from './aligner.queries'
import { sendAlignerTestReminder } from './aligner.reminders'

// Each action is a door from the phone into the server. Anyone can knock on it directly, so
// every one checks who is signed in and checks its input with zod before a use case runs.

/** Biggest photo a check-in accepts; the phone shrinks photos well below this before sending. */
const PHOTO_MAX_BYTES = 4 * 1024 * 1024

const invalid = { ok: false, error: 'invalid-input' } as const

/** Checks the input, then runs one use case on it; bad input never reaches the database. */
const withInput = async <I, T>(
  schema: z.ZodType<I>,
  input: unknown,
  run: (app: AlignerContainer, value: I) => Promise<Result<T, AlignerError>>,
): Promise<Result<T, AlignerError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return invalid
  return run(await getSignedInAligner(), parsed.data)
}

const whole = z.number().int()
const id = z.uuid()

const settingsSchema = z.object({
  startedAt: z.date(),
  trayStartedAt: z.date(),
  totalTrays: whole,
  currentTray: whole,
  daysPerTray: whole,
  extraDays: whole,
  goalHours: z.number(),
})

const outBreakEntrySchema = z.object({
  id: id.nullable(),
  times: z.object({ startedAt: z.date(), endedAt: z.date() }),
})

/** Everything the screens show: treatment, breaks, check-ins and photo addresses. */
export const getOverview = async () => (await getSignedInAligner()).getOverview()

/** Another household member's treatment to look at; only reads, so it changes nothing. */
export const getSharedOverview = async () => (await getSignedInAligner()).getSharedOverview()

/** More photos than any screen shows at once; a bigger list is refused. */
const PHOTO_PATHS_MAX = 300

/**
 * A photo path as the store saves it, inside the household's folder: never from the root and
 * never climbing out with `..`. The store also puts the household in front, and the bucket
 * policy decides what can be read, so this only keeps odd input away from storage.
 */
const photoPathSchema = z
  .string()
  .min(1)
  .max(300)
  .refine((path) => !path.startsWith('/') && !path.split('/').includes('..'))

const photoPathsSchema = z.array(photoPathSchema).max(PHOTO_PATHS_MAX)

/**
 * Addresses for the photos a screen is about to show, signed in one call. Opening the app signs
 * none; the Photos and Compare screens ask when they show photos. Bad input signs nothing.
 */
export const getPhotoUrls = async (paths: unknown): Promise<Record<string, string>> => {
  const parsed = photoPathsSchema.safeParse(paths)
  if (!parsed.success) return {}
  return (await getSignedInAligner()).getPhotoUrls(parsed.data)
}

export const startTreatment = async (settings: unknown) =>
  withInput(settingsSchema, settings, (app, value) => app.startTreatment(value))

export const updateTreatment = async (settings: unknown) =>
  withInput(settingsSchema, settings, (app, value) => app.updateTreatment(value))

export const toggleAligners = async (now: unknown) =>
  withInput(z.date(), now, (app, value) => app.toggleAligners(value))

export const saveOutBreak = async (entry: unknown) =>
  withInput(outBreakEntrySchema, entry, (app, value) => app.saveOutBreak(value))

export const deleteOutBreak = async (breakId: unknown) =>
  withInput(id, breakId, (app, value) => app.deleteOutBreak(value))

export const keepTrayLonger = async () => (await getSignedInAligner()).keepTrayLonger()

export const startNextTray = async (now: unknown) =>
  withInput(z.date(), now, (app, value) => app.startNextTray(value))

export const changeTotalTrays = async (by: unknown) =>
  withInput(whole.min(-100).max(100), by, (app, value) => app.changeTotalTrays(value))

export const deleteCheckin = async (checkinId: unknown) =>
  withInput(id, checkinId, (app, value) => app.deleteCheckin(value))

const pairSchema = z.object({ firstId: id, secondId: id })

/** The saved AI comparison of two weeks, or null; only reads. */
export const getComparison = async (pair: unknown) =>
  withInput(pairSchema, pair, (app, value) => app.getComparison(value))

/**
 * Has the AI compare two weeks' photos. Only the two check-in ids come from the phone: the
 * server loads the photos itself, as the signed-in person, so nobody can send other pictures.
 */
export const compareCheckins = async (request: unknown) =>
  withInput(pairSchema.extend({ fresh: z.boolean() }), request, (app, value) =>
    app.compareCheckins(value),
  )

const photoSchema = z
  .instanceof(Blob)
  .refine((photo) => photo.size > 0 && photo.size <= PHOTO_MAX_BYTES)
  .refine((photo) => photo.type.startsWith('image/'))

const checkinFormSchema = z.object({
  id: id.nullable(),
  takenOn: z.string(),
  note: z.string(),
  newPhotos: z.partialRecord(z.enum(PHOTO_ANGLES), photoSchema),
})

/**
 * Saves a week's photos. Files can't travel inside a plain object, so the phone sends a form:
 * `id` (empty for a new check-in), `takenOn`, `note`, and `photo-left` / `-front` / `-right`.
 */
export const saveCheckin = async (form: FormData) => {
  const photoEntries = PHOTO_ANGLES.flatMap((angle) => {
    const photo = form.get(`photo-${angle}`)
    return photo === null ? [] : [[angle, photo] as const]
  })
  const draft = {
    id: form.get('id') || null,
    takenOn: form.get('takenOn'),
    note: form.get('note') ?? '',
    newPhotos: Object.fromEntries(photoEntries) as Partial<Record<PhotoAngle, unknown>>,
  }
  return withInput(checkinFormSchema, draft, (app, value) => app.saveCheckin(value))
}

/** Sends a test reminder to the signed-in person's phones; true when one went out. */
export const sendTestReminder = async () => sendAlignerTestReminder()
