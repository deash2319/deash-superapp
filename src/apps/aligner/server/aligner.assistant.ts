import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import type { AlignerOverview } from '../application/aligner-get-overview.use-case'
import { addDays, minutesBetween, startOfDay, toDateKey } from '../domain/aligner-day.entity'
import { findOpenBreak } from '../domain/aligner-out-break.entity'
import { trayInfo, treatmentProgress } from '../domain/aligner-treatment.entity'
import { wearDay } from '../domain/aligner-wear-day.entity'
import { createMockAlignerContainer } from './aligner.container'

const RECENT_DAYS = 7
const RECENT_CHECKINS = 3

// TODO(aligner): read through the signed-in person's Supabase session, so row-level security
// decides what the assistant sees, once the screens are wired to Supabase — #13
const loadOverview = ({ now }: AssistantContext) =>
  createMockAlignerContainer('sample', now).getOverview()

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
        'Aligner treatment right now: tray in use out of the total, day on this tray, date of ' +
        'the next tray change, trays done, hours worn today against the daily goal, and ' +
        'whether the aligners are out at the moment.',
      run: async (context) => summariseToday(await loadOverview(context), context.now),
    },
    {
      id: 'aligner.recent',
      label: `${name}: last 7 days`,
      description:
        'Aligner wear for each of the last 7 days (hours worn, whether the daily goal was met) ' +
        'and the latest progress photo check-ins with their notes.',
      run: async (context) => summariseRecent(await loadOverview(context), context.now),
    },
  ],
  suggestions: ['Which aligner tray am I on?', 'Did I hit my aligner wear goal this week?'],
})
