import 'server-only'
import { z } from 'zod'
import { generateObject, type AiError, type AiMessage } from '@/integrations/ai/ai'
import type { CompareSide, PhotoComparer } from '../application/aligner.ports'
import { PHOTO_ANGLES } from '../domain/aligner.constants'
import {
  COMPARISON_CLARITY,
  COMPARISON_OVERALL,
  tidyReading,
} from '../domain/aligner-photo-comparison.entity'

// The model answers in this shape. No length limits here: Gemini may run long, and a reply
// that breaks a limit would be thrown away. `tidyReading` cuts it to size instead.
export const aiComparisonSchema = z.object({
  summary: z
    .string()
    .describe(
      'Two or three plain sentences on how the teeth changed from the earlier week to the later one.',
    ),
  overall: z
    .enum(COMPARISON_OVERALL)
    .describe('The overall change in how straight and even the teeth look, from the photos only.'),
  alignment: z
    .array(z.string())
    .describe(
      'Three to five short points on how the alignment changed, reading every view together: upper and lower teeth, gaps, crowding, rotated or tipped teeth, the midline and the bite where visible. Name the teeth by place, such as "upper front teeth" or "lower left side". Say when a point is slight.',
    ),
  angles: z
    .array(
      z.object({
        angle: z.enum(PHOTO_ANGLES),
        clarity: z
          .enum(COMPARISON_CLARITY)
          .describe(
            'clear when the change is easy to see, slight when small, hard-to-tell when the photos do not show it.',
          ),
        changes: z
          .array(z.string())
          .describe(
            'One or two short observations for this angle, such as a gap closing or a tooth turning.',
          ),
      }),
    )
    .describe('One entry for each angle that has a photo in both weeks.'),
  photoNotes: z
    .array(z.string())
    .describe(
      'Differences in lighting, distance, focus or camera angle that make the comparison less certain. Empty when the photos match well.',
    ),
})

export const COMPARE_SYSTEM = [
  'You compare two sets of photos of the same person wearing clear aligners, taken weeks apart.',
  'Each set has up to three views: left, front and right. Compare each view with the same view from the other week,',
  'then read all the views together for a thorough picture of how the alignment changed.',
  'Look at the upper and lower teeth in turn: gaps opening or closing, crowding easing, teeth turning or tipping',
  'into line, the arch shape, whether the upper and lower midlines line up, and the bite where visible.',
  'Describe only what you can see.',
  'Say when a change is slight or when the photos cannot show it. Do not guess or exaggerate progress.',
  'Note differences in lighting, distance or camera angle that make the comparison less certain.',
  'Write plain, kind sentences for the wearer. Do not give medical or dental advice, diagnose anything,',
  'or tell them what to do about their treatment; their orthodontist does that.',
].join(' ')

const ANGLE_WORDS = { left: 'left side', front: 'front', right: 'right side' } as const

/** The photos as one message: each picture is introduced by a line naming its week and view. */
export const toCompareMessages = ({
  earlier,
  later,
}: {
  earlier: CompareSide
  later: CompareSide
}): AiMessage[] => {
  const sides = [
    { name: 'Earlier week', side: earlier },
    { name: 'Later week', side: later },
  ]
  const images = sides.flatMap(({ side }) =>
    side.photos.map(({ mimeType, base64 }) => ({ mimeType, base64 })),
  )
  const order = sides
    .flatMap(({ name, side }) =>
      side.photos.map((photo) => `${name} (${side.takenOn}), ${ANGLE_WORDS[photo.angle]}`),
    )
    .map((label, index) => `Photo ${index + 1}: ${label}.`)
  return [
    {
      role: 'user',
      text: ['Compare how the teeth changed between these two weeks.', ...order].join('\n'),
      images,
    },
  ]
}

const ERRORS: Record<AiError['kind'], 'ai-busy' | 'ai-unavailable' | 'ai-blocked'> = {
  'not-configured': 'ai-unavailable',
  'rate-limited': 'ai-busy',
  blocked: 'ai-blocked',
  'invalid-output': 'ai-unavailable',
  failed: 'ai-unavailable',
}

/** The real comparer: Gemini through the shared AI helper (ADR-0002), on the server only. */
export const geminiPhotoComparer: PhotoComparer = async (pair) => {
  const result = await generateObject({
    task: 'aligner-compare',
    system: COMPARE_SYSTEM,
    messages: toCompareMessages(pair),
    schema: aiComparisonSchema,
  })
  if (!result.ok) {
    console.error('aligner compare failed', result.error.kind, result.error.detail ?? '')
    return { ok: false, error: ERRORS[result.error.kind] }
  }
  const compared = pair.later.photos.map((photo) => photo.angle)
  const reading = tidyReading(result.value, compared)
  if (!reading) {
    console.error('aligner compare failed', 'empty summary')
    return { ok: false, error: 'ai-unavailable' }
  }
  return { ok: true, value: reading }
}
