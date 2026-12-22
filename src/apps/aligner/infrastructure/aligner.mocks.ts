/**
 * Sample data the app runs on in the browser while the screens are reviewed. It stands in for
 * the database, so it lives with the other outside-world code.
 */
import type { PhotoComparer } from '../application/aligner.ports'
import { PHOTO_ANGLES, TREATMENT_DEFAULTS } from '../domain/aligner.constants'
import { addDays, startOfDay, toDateKey } from '../domain/aligner-day.entity'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import type { AlignerOverview } from '../application/aligner-get-overview.use-case'

/** The wearer the sample data belongs to, until sign-in gives the real one (#13). */
export const MOCK_WEARER_ID = 'mock-wearer'
const MOCK_TREATMENT = 'mock-treatment'

/** The other household member whose sample treatment can be viewed (never a real name). */
export const MOCK_SHARED_WEARER_ID = 'mock-other-wearer'
export const MOCK_SHARED_WEARER_NAME = 'Alex'

/** Breakfast, lunch and dinner: 2 hours out, so a day with only meals just meets a 22h goal. */
const MEALS = [
  [7, 30, 8, 0],
  [12, 30, 13, 10],
  [19, 0, 19, 50],
] as const
/** Every fourth day also has a long coffee, so the week chart shows some missed days. */
const COFFEE = [15, 0, 16, 30] as const

const at = (day: Date, hour: number, minute: number) => {
  const time = new Date(day)
  time.setHours(hour, minute, 0, 0)
  return time
}

const slotsFor = (daysAgo: number) => (daysAgo % 4 === 1 ? [...MEALS, COFFEE] : MEALS)

const mockBreaks = (now: Date): OutBreak[] =>
  Array.from({ length: 14 }, (_, daysAgo) => addDays(startOfDay(now), -daysAgo))
    .flatMap((day, daysAgo) => slotsFor(daysAgo).map((slot) => ({ day, slot })))
    .map(({ day, slot }, index) => ({
      id: `mock-break-${index}`,
      treatmentId: MOCK_TREATMENT,
      startedAt: at(day, slot[0], slot[1]),
      endedAt: at(day, slot[2], slot[3]),
    }))
    // Only finished breaks, so the app opens with the aligners in.
    .filter((outBreak) => outBreak.endedAt <= now)

/** A soft coloured card with the week and angle written on it, standing in for a photo. */
const placeholderPhoto = (label: string, hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640">` +
      `<rect width="480" height="640" fill="hsl(${hue} 55% 82%)"/>` +
      `<text x="240" y="330" font-family="sans-serif" font-size="44" text-anchor="middle" ` +
      `fill="hsl(${hue} 40% 28%)">${label}</text></svg>`,
  )}`

/** Weeks 1 to 8, except week 4. The current week has none yet, so the reminder card shows. */
const MOCK_WEEKS = [1, 2, 3, 5, 6, 7, 8]

const mockCheckins = (startedAt: Date) => {
  const photoUrls: Record<string, string> = {}
  const checkins: PhotoCheckin[] = MOCK_WEEKS.map((week) => {
    const photos = Object.fromEntries(
      PHOTO_ANGLES.map((angle) => {
        // Week 2 has no left photo, to show a missing angle.
        if (week === 2 && angle === 'left') return [angle, null]
        const path = `mock/week-${week}-${angle}.jpg`
        photoUrls[path] = placeholderPhoto(`Week ${week} · ${angle}`, 260 + week * 6)
        return [angle, path]
      }),
    ) as PhotoCheckin['photos']
    return {
      id: `mock-checkin-${week}`,
      treatmentId: MOCK_TREATMENT,
      takenOn: toDateKey(addDays(startedAt, (week - 1) * 7)),
      note: week === 5 ? 'New attachments on the top teeth' : null,
      photos,
    }
  }).reverse()
  return { checkins, photoUrls }
}

/** Trays 1 to 9 six days apart from the start (tray 9 runs longer), then the tray in use. */
const mockTrayChanges = (treatment: Treatment): TrayChange[] => [
  ...Array.from({ length: treatment.currentTray - 1 }, (_, index) => ({
    id: `mock-tray-${index + 1}`,
    treatmentId: treatment.id,
    tray: index + 1,
    startedAt: addDays(treatment.startedAt, index * 6),
  })),
  {
    id: `mock-tray-${treatment.currentTray}`,
    treatmentId: treatment.id,
    tray: treatment.currentTray,
    startedAt: treatment.trayStartedAt,
  },
]

/**
 * Sample data: an overview, plus the placeholder pictures its photo paths point to, which the
 * memory photo store is seeded with (the overview itself carries no photo addresses).
 */
export type AlignerMockOverview = AlignerOverview & { photoUrls: Record<string, string> }

/** Nine weeks into a 23-tray treatment, on day 4 of tray 10, with two weeks of breaks. */
export const createAlignerMocks = (now: Date): AlignerMockOverview & { treatment: Treatment } => {
  const startedAt = at(addDays(startOfDay(now), -60), 9, 0)
  const treatment: Treatment = {
    id: MOCK_TREATMENT,
    wearerId: MOCK_WEARER_ID,
    startedAt,
    trayStartedAt: at(addDays(startOfDay(now), -3), 21, 0),
    totalTrays: TREATMENT_DEFAULTS.totalTrays,
    currentTray: 10,
    daysPerTray: TREATMENT_DEFAULTS.daysPerTray,
    extraDays: 0,
    goalHours: TREATMENT_DEFAULTS.goalHours,
  }
  return {
    treatment,
    breaks: mockBreaks(now),
    trayChanges: mockTrayChanges(treatment),
    ...mockCheckins(startedAt),
  }
}

const OTHER = 'mock-other'

/**
 * The same sample, as another household member's treatment to look at. Its rows get their own
 * ids, so both treatments can sit in the same sample data without mixing.
 */
export const createSharedAlignerMocks = (now: Date) => {
  const overview = createAlignerMocks(now)
  const treatmentId = `${OTHER}-treatment`
  const theirs = <T extends { id: string; treatmentId: string }>(rows: readonly T[]) =>
    rows.map((row) => ({ ...row, id: `${OTHER}-${row.id}`, treatmentId }))
  return {
    wearerName: MOCK_SHARED_WEARER_NAME,
    overview: {
      ...overview,
      treatment: { ...overview.treatment, id: treatmentId, wearerId: MOCK_SHARED_WEARER_ID },
      breaks: theirs(overview.breaks),
      trayChanges: theirs(overview.trayChanges),
      checkins: theirs(overview.checkins),
    },
  }
}

/**
 * Stands in for the AI with the sample data: a fixed reading for the angles it was given, so
 * the Compare screen can be tried and tested without Gemini.
 */
export const mockPhotoComparer: PhotoComparer = async ({ earlier, later }) => ({
  ok: true,
  value: {
    summary: `Sample reading from ${earlier.takenOn} to ${later.takenOn}: the teeth look a little more even.`,
    overall: 'more-aligned',
    alignment: ['The upper front teeth look a little more even.'],
    angles: later.photos.map(({ angle }) => ({
      angle,
      clarity: angle === 'front' ? 'clear' : 'slight',
      changes: [`The ${angle} view looks a little more even.`],
    })),
    photoNotes: ['Sample photos, so this reading is made up.'],
  },
})
