import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { AlignerOverview } from '../application/aligner-get-overview.use-case'
import { addDays, minutesBetween, startOfDay, toDateKey } from '../domain/aligner-day.entity'
import { findOpenBreak } from '../domain/aligner-out-break.entity'
import { trayInfo, treatmentProgress } from '../domain/aligner-treatment.entity'
import { wearDay } from '../domain/aligner-wear-day.entity'
import { getSignedInAligner } from './aligner.queries'

const RECENT_DAYS = 7
const RECENT_CHECKINS = 3

/**
 * The asker's own treatment and the other wearer's, read as the person asking so row-level
 * security decides what the assistant sees. Ask reads both, each labelled (ADR-0013).
 */
const loadBoth = async () => {
  const aligner = await getSignedInAligner()
  const [own, other] = await Promise.all([aligner.getOverview(), aligner.getSharedOverview()])
  return { own, other }
}

type Both = Awaited<ReturnType<typeof loadBoth>>

/**
 * One summary for each wearer: `asker` is the person asking; `otherPerson` is the other
 * household member's treatment with their name, or null when they have none.
 */
export const forBoth = <T>({ own, other }: Both, summarise: (overview: AlignerOverview) => T) => ({
  asker: summarise(own),
  otherPerson: other ? { name: other.wearerName, ...summarise(other.overview) } : null,
})

/**
 * The treatment as the asker's phone tells the time. The day maths reads a Date's local fields,
 * and the server runs in UTC, so in Singapore "today" would only start at 8 AM. Each time moves
 * by the same offset, so lengths of time stay as they are.
 */
export const inPhoneTime = (
  { treatment, breaks, ...rest }: AlignerOverview,
  { now, timeZone }: AssistantContext,
) => {
  const phone = (at: Date) => new Date(wallClockIn(timeZone, at))
  const overview: AlignerOverview = {
    ...rest,
    treatment: treatment && {
      ...treatment,
      startedAt: phone(treatment.startedAt),
      trayStartedAt: phone(treatment.trayStartedAt),
    },
    breaks: breaks.map((item) => ({
      ...item,
      startedAt: phone(item.startedAt),
      endedAt: item.endedAt && phone(item.endedAt),
    })),
  }
  return { overview, now: phone(now) }
}

/** Hours to one decimal place: 125 minutes → 2.1. */
const hours = (minutes: number) => Math.round(minutes / 6) / 10

const noTreatment = { hasTreatment: false } as const

/** The tray in use and today's wear, as the Today screen shows them. */
export const summariseToday = ({ treatment, breaks }: AlignerOverview, now: Date) => {
  if (!treatment) return noTreatment
  const tray = trayInfo(treatment, now)
  const { traysDone, percent } = treatmentProgress(treatment)
  const today = wearDay({ day: now, treatmentStartedAt: treatment.startedAt, breaks, now })
  const open = findOpenBreak(breaks)
  return {
    hasTreatment: true as const,
    trayInUse: treatment.currentTray,
    totalTrays: treatment.totalTrays,
    dayOnThisTray: tray.day,
    plannedDaysOnThisTray: tray.plannedDays,
    nextTrayChangeOn: toDateKey(tray.nextChange),
    traysDone,
    percentDone: percent,
    dailyGoalHours: treatment.goalHours,
    hoursWornToday: hours(today.wornMinutes),
    hoursOutToday: hours(today.outMinutes),
    alignersOutNow: open !== undefined,
    minutesOutSoFar: open ? minutesBetween(open.startedAt, now) : null,
  }
}

/** Wear for each of the last days and the latest photo check-ins. */
export const summariseRecent = ({ treatment, breaks, checkins }: AlignerOverview, now: Date) => {
  if (!treatment) return noTreatment
  const goalMinutes = treatment.goalHours * 60
  const days = Array.from({ length: RECENT_DAYS }, (_, daysAgo) =>
    addDays(startOfDay(now), -daysAgo),
  )
    .filter((day) => addDays(day, 1) > treatment.startedAt)
    .map((day) => {
      const worn = wearDay({ day, treatmentStartedAt: treatment.startedAt, breaks, now })
      return {
        date: toDateKey(day),
        hoursWorn: hours(worn.wornMinutes),
        isToday: day.getTime() === startOfDay(now).getTime(),
        metGoal: worn.wornMinutes >= goalMinutes,
      }
    })
  return {
    hasTreatment: true as const,
    dailyGoalHours: treatment.goalHours,
    days,
    photoCheckins: {
      count: checkins.length,
      latest: checkins.slice(0, RECENT_CHECKINS).map(({ takenOn, note }) => ({ takenOn, note })),
    },
  }
}

type AppNames = { slug: string; name: string }

/** What the Our Hub assistant may read from Aligner Tracker. Read-only. */
export const createAlignerAssistantSource = ({ slug, name }: AppNames): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'aligner.today',
      label: `${name}: today`,
      description:
        'Aligner treatment right now, for the person asking and for the other person in the ' +
        'household, each labelled: tray in use out of the total, day on this tray, date of ' +
        'the next tray change, trays done, hours worn today against the daily goal, and ' +
        'whether the aligners are out at the moment.',
      run: async (context) =>
        forBoth(await loadBoth(), (saved) => {
          const { overview, now } = inPhoneTime(saved, context)
          return summariseToday(overview, now)
        }),
    },
    {
      id: 'aligner.recent',
      label: `${name}: last 7 days`,
      description:
        'Aligner wear for each of the last 7 days (hours worn, whether the daily goal was met) ' +
        'and the latest progress photo check-ins with their notes, for the person asking and ' +
        'for the other person in the household, each labelled.',
      run: async (context) =>
        forBoth(await loadBoth(), (saved) => {
          const { overview, now } = inPhoneTime(saved, context)
          return summariseRecent(overview, now)
        }),
    },
  ],
  suggestions: ['Which aligner tray am I on?', 'Did I hit my aligner wear goal this week?'],
})
