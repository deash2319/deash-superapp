import { z } from 'zod'
import { generateObject, type AiError } from '@/integrations/ai/ai'
import type { Result } from '@/lib/result'
import type { CoachError, FitnessCoach } from '../application/fitness.ports'
import { NOTE_MAX_LENGTH, type CardioActivity } from '../domain/fitness.constants'
import {
  calorieEstimateSchema,
  formTipsSchema,
  routineDraftSchema,
  type CalorieAsk,
  type CalorieEstimate,
  type FormTips,
  type RoutineDraft,
} from '../domain/fitness-coach.entity'

const NOT_MEDICAL =
  'You are a gym coach, not a doctor or physiotherapist. Never diagnose, never suggest treatment, ' +
  'and if an injury is listed, tell the person to stop any movement that hurts.'

export const ROUTINE_SYSTEM = `You write a weekly gym routine for one person.
You get their goal, days per week, minutes per session, an optional note, the lifts they can log
(each with an exerciseKey, muscle group, the body areas it loads and about their 3-rep max), their
injuries (area, side, and level: "avoid" or "careful"), and how their body is doing (body).
Rules:
- Use only exerciseKey values from the lifts list. Lifts with known true are ones they already do:
  prefer those, and bring in a new one when it fills a gap or suits an injury better.
- Lifts with isHold true are held for time: give their sets, and 1 for both rep numbers.
- Never include a lift that loads an area marked "avoid". For "careful" areas pick gentler lifts and
  keep percentOfMax at 70 or less.
- body.trained is what was trained in the last seven days: sets by the muscle they mainly work, and
  whether a weight went up. body.feelings, when given, is how the body felt daysAgo days ago:
  "good_sore", "too_sore", "unworked" (trained but not felt) or "hurts". An empty marks list means
  all felt normal.
- Feelings are hints, never measurements. Give too_sore muscles less work or more rest. unworked
  may mean another exercise for that muscle suits them better, but a weight that went up says more.
  Leave out lifts that load a part that hurts. Never call a workout bad for not leaving someone
  sore, and never aim for soreness.
- Make one day per training day in a week, up to the days per week asked, and fit each day into the
  minutes per session, including rests.
- Order each day with the hardest compound lift first.
- percentOfMax is the share of the estimated one-rep max to start at. The given max is about 3
  reps. Use null for body-weight lifts and for lifts with no max.
- Strength: mostly 3 to 6 reps. Muscle: 6 to 12 reps. General fitness: 8 to 15 reps.
- name is a short plain name like "Upper lower". summary is two or three plain sentences on how the
  plan works and how to add weight. Notes on a lift are one short sentence or empty.
${NOT_MEDICAL}`

export const TODAY_SYSTEM = `You plan ONE gym workout for one person, to do today.
You get what they want to train (focus: "any" means you pick), the minutes they have, an optional
note, the lifts they can log (each with an exerciseKey, muscle group, the body areas it loads and
about their 3-rep max), their injuries (area, side, and level: "avoid" or "careful"), and their
training of the last two weeks, newest first (daysAgo, minutes, lifts with the number of sets and
the top set, and cardio), and how their body is doing (body).
Rules:
- Use only exerciseKey values from the lifts list. Prefer lifts with known true, and bring in a new
  one when it fills a gap or suits an injury better.
- Lifts with isHold true are held for time: give their sets, and 1 for both rep numbers.
- Look at what was trained in the last two or three days and how hard, cardio and dancing included.
  With focus "any", pick the muscle groups that are most rested or were trained least. With another
  focus, keep to it, but go lighter on what was worked hard yesterday and say so.
- Never include a lift that loads an area marked "avoid". For "careful" areas pick gentler lifts and
  keep percentOfMax at 70 or less.
- body.trained is what was trained in the last seven days: sets by the muscle they mainly work, and
  whether a weight went up. body.feelings, when given, is how the body felt daysAgo days ago:
  "good_sore", "too_sore", "unworked" (trained but not felt) or "hurts". An empty marks list means
  all felt normal.
- Feelings are hints, never measurements. Give too_sore muscles less work or more rest. unworked
  may mean another exercise for that muscle suits them better, but a weight that went up says more.
  Leave out lifts that load a part that hurts. Never call a workout bad for not leaving someone
  sore, and never aim for soreness.
- Fit the workout into the minutes, rests and a few warm-up sets included. About one lift for every
  10 minutes is a good guide. Hardest compound lift first.
- percentOfMax is the share of the estimated one-rep max to start at. The given max is about 3
  reps. Use null for body-weight lifts and for lifts with no max. The app decides the final weight.
- name is a short plain name like "Pull and core". summary is one or two plain sentences on why this
  workout fits today. Notes on a lift are one short sentence or empty.
${NOT_MEDICAL}`

export const FORM_SYSTEM = `You give short form advice for one gym lift.
You get the lift's name, the body areas it loads, and the person's injuries in those areas (area,
side, and level: "avoid" or "careful").
cues: three to five short instructions for doing the lift well, in the order they happen.
mistakes: up to three common mistakes, each with what to do instead.
injuryNotes: for each injury listed, one way to adapt the lift (grip, range, tempo, load or a
gentler variation), or to skip it if the level is "avoid". Empty when no injuries are listed.
Keep every line under 25 words and in plain words.
${NOT_MEDICAL}`

export const CALORIES_SYSTEM = `You estimate the ACTIVE calories (kcal) one person burnt in one workout: what the
workout added on top of the calories their body burns at rest in the same time. They add your figure
to a daily food target that already covers rest, so including rest would count it twice.
You get the kind of workout, its length in minutes, their body weight in kg (null if unknown), the
lifts done and any cardio (activity, seconds, metres, speed, average heart rate, and intensity as
they felt it: easy, moderate or hard).
Each lift lists its sets in the order done: kg, reps, heldSeconds for a hold, how hard it was, and
the minutes since the set before it, which is mostly rest.
- Lighter sets before the heavier ones of a lift are warm-ups: count them, for less.
- When isBodyweight is true the body itself is lifted and kg is only what was added to it.
- Judge a hold by heldSeconds; it has no reps.
- effort is easy (4 or more reps left), moderate (2 or 3) or hard (0 or 1). effortFrom "last time"
  is taken from an earlier set like it, so trust it a little less. null means unknown: judge from
  the weights, reps and rests, and do not assume it was hard.
Work it out as (MET - 1) x body weight in kg x hours. Resistance training over a whole session,
pauses between sets included, is about 3.5 MET, up to 6 when it was hard with little rest. For
cardio pick the MET from the activity and what is known about it: speed first, then heart rate, then
intensity. If body weight is null, assume 75 kg and say so. Give kcal as a whole number. note is one
short sentence on what drove the figure.`

/** What to weigh for each cardio activity; only the ones in the workout are sent. */
const CARDIO_GUIDANCE: Record<CardioActivity, string> = {
  run: 'run: go by speed, about 1 MET per km/h from 8 to 13 km/h.',
  walk: 'walk: go by speed, about 3 MET at 4 km/h, 3.8 at 5 and 5.5 at 6.5.',
  cycle: 'cycle: go by speed, about 6.8 MET at 17 km/h, 8 at 20 and 10 at 24.',
  row: 'row: go by intensity and pace, about 5 MET when moderate and 7.5 or more when hard.',
  swim:
    'swim: go by intensity and pace together, about 5.8 MET for slow laps, 8 for medium and 9.8 ' +
    'for fast ones.',
  dance:
    'dance: activePercent is the share of the session spent dancing; the rest was standing and ' +
    'watching at about 1.3 MET. intensity is how hard it was while dancing, about 4.5 MET when ' +
    'easy, 6.8 when moderate and 9.8 when hard. Weigh the two by activePercent once; do not ' +
    'also use a lower class or rehearsal average, which already has the pauses in it.',
  basketball:
    'basketball: activePercent is the share of the session spent moving; the rest was standing at ' +
    'about 1.3 MET. intensity is how hard it was while moving, about 6 MET when easy, 7.5 when ' +
    'moderate and 8 in a hard game. Weigh the two by activePercent once.',
  elliptical: 'elliptical: go by intensity, about 5 MET when moderate and 9 when hard.',
  hiit: 'hiit: go by intensity, about 7 MET when moderate and 11 when hard, pauses included.',
  other:
    'other: go by intensity and heart rate, about 4 to 8 MET while moving. activePercent, when ' +
    'known, is the share of the session spent moving; count the rest at about 1.3 MET.',
}

/** The calorie prompt, with a line for each activity that was done. */
const caloriesSystem = (input: CalorieAsk) => {
  const done = new Set(input.cardio.map((entry) => entry.activity))
  return [CALORIES_SYSTEM, ...[...done].map((activity) => CARDIO_GUIDANCE[activity])].join('\n')
}

const aiExercisesSchema = z.array(
  z.object({
    exerciseKey: z.string(),
    sets: z.number(),
    repsLow: z.number(),
    repsHigh: z.number(),
    percentOfMax: z.number().nullable(),
    restSeconds: z.number(),
    note: z.string(),
  }),
)

const aiTodaySchema = z.object({
  name: z.string(),
  summary: z.string(),
  exercises: aiExercisesSchema,
})

const aiRoutineSchema = z.object({
  name: z.string(),
  summary: z.string(),
  days: z.array(
    z.object({
      name: z.string(),
      exercises: aiExercisesSchema,
    }),
  ),
})

const aiTipsSchema = z.object({
  cues: z.array(z.string()),
  mistakes: z.array(z.string()),
  injuryNotes: z.array(z.string()),
})

const aiCaloriesSchema = z.object({ kcal: z.number(), note: z.string() })

const clip = (text: string, max: number) => text.trim().slice(0, max)
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, Math.round(value)))

/** Brings Gemini's numbers into range and drops empty lines, so a near miss is not a failure. */
export const tidyRoutine = (ai: z.output<typeof aiRoutineSchema>): RoutineDraft => ({
  name: clip(ai.name, 60) || 'Coach routine',
  summary: clip(ai.summary, 600) || 'A routine from the coach.',
  days: ai.days
    .slice(0, 7)
    .map((day, index) => ({
      name: clip(day.name, 40) || `Day ${index + 1}`,
      exercises: day.exercises.slice(0, 10).map((planned) => {
        const low = clamp(planned.repsLow, 1, 30)
        const high = clamp(planned.repsHigh, 1, 30)
        return {
          exerciseKey: clip(planned.exerciseKey, 40),
          sets: clamp(planned.sets, 1, 8),
          repsLow: Math.min(low, high),
          repsHigh: Math.max(low, high),
          percentOfMax: planned.percentOfMax === null ? null : clamp(planned.percentOfMax, 30, 100),
          restSeconds: clamp(planned.restSeconds, 30, 300),
          note: clip(planned.note, NOTE_MAX_LENGTH),
        }
      }),
    }))
    .filter((day) => day.exercises.length > 0),
})

/** One workout as a draft of one day, so it goes through the same checks as a routine. */
export const tidyToday = ({ name, summary, exercises }: z.output<typeof aiTodaySchema>) =>
  tidyRoutine({
    name: clip(name, 40) || "Today's workout",
    summary: clip(summary, 600) || 'A workout from the coach.',
    days: [{ name: clip(name, 40) || "Today's workout", exercises }],
  })

const lines = (items: readonly string[], max: number) =>
  items
    .map((item) => clip(item, 200))
    .filter(Boolean)
    .slice(0, max)

export const tidyTips = (ai: z.output<typeof aiTipsSchema>): FormTips => ({
  cues: lines(ai.cues, 6),
  mistakes: lines(ai.mistakes, 5),
  injuryNotes: lines(ai.injuryNotes, 4),
})

export const tidyCalories = (ai: z.output<typeof aiCaloriesSchema>): CalorieEstimate => ({
  kcal: clamp(ai.kcal, 0, 5000),
  note: clip(ai.note, NOTE_MAX_LENGTH),
})

const ERRORS: Record<AiError['kind'], CoachError> = {
  'not-configured': 'coach-unavailable',
  'rate-limited': 'coach-busy',
  blocked: 'coach-failed',
  'invalid-output': 'coach-failed',
  failed: 'coach-failed',
}

const ask = async <Loose extends z.ZodType, Out>({
  task,
  system,
  intro,
  input,
  loose,
  tidy,
  strict,
}: {
  task: string
  system: string
  intro: string
  input: unknown
  loose: Loose
  tidy: (value: z.output<Loose>) => Out
  strict: z.ZodType<Out>
}): Promise<Result<Out, CoachError>> => {
  const result = await generateObject({
    task,
    system,
    messages: [{ role: 'user', text: `${intro}\n${JSON.stringify(input)}` }],
    schema: loose,
  })
  if (!result.ok) {
    console.error(`${task} failed`, result.error.kind, result.error.detail ?? '')
    return { ok: false, error: ERRORS[result.error.kind] }
  }
  const checked = strict.safeParse(tidy(result.value))
  return checked.success ? { ok: true, value: checked.data } : { ok: false, error: 'coach-failed' }
}

/** The real coach: Gemini through the shared AI helper (ADR-0002). Server only. */
export const geminiCoach: FitnessCoach = {
  draftRoutine: (input) =>
    ask({
      task: 'fitness-routine',
      system: ROUTINE_SYSTEM,
      intro: 'Write a routine for this person:',
      input,
      loose: aiRoutineSchema,
      tidy: tidyRoutine,
      strict: routineDraftSchema,
    }),
  planToday: (input) =>
    ask({
      task: 'fitness-today',
      system: TODAY_SYSTEM,
      intro: 'Plan a workout for this person for today:',
      input,
      loose: aiTodaySchema,
      tidy: tidyToday,
      strict: routineDraftSchema,
    }),
  formTips: (input) =>
    ask({
      task: 'fitness-form',
      system: FORM_SYSTEM,
      intro: 'Give form advice for this lift:',
      input,
      loose: aiTipsSchema,
      tidy: tidyTips,
      strict: formTipsSchema,
    }),
  estimateCalories: (input) =>
    ask({
      task: 'fitness-calories',
      system: caloriesSystem(input),
      intro: 'Estimate the calories for this workout:',
      input,
      loose: aiCaloriesSchema,
      tidy: tidyCalories,
      strict: calorieEstimateSchema,
    }),
}
