import type { Result } from '@/lib/result'
import type { PhotoAngle } from '../domain/aligner-photo-checkin.entity'
import type { ComparisonReading } from '../domain/aligner-photo-comparison.entity'
import type { InlinePhoto } from './aligner-photo.repository'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** One photo of a check-in, labelled by angle, ready to send to the AI. */
export type ComparePhoto = InlinePhoto & { angle: PhotoAngle }

/** One week of the pair: its day and the photos to compare. */
export type CompareSide = { takenOn: string; photos: readonly ComparePhoto[] }

/**
 * Reads how the teeth changed between two weeks' photos. The real one asks Gemini on the
 * server; tests and the sample data use a fake. Only the compared angles are sent.
 */
export type PhotoComparer = (pair: {
  earlier: CompareSide
  later: CompareSide
}) => Promise<Result<ComparisonReading, 'ai-busy' | 'ai-unavailable' | 'ai-blocked'>>
