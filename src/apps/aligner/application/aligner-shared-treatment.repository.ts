import type { Treatment } from '../domain/aligner-treatment.entity'

/** Another household member's treatment, with the name they go by in the app. */
export type SharedTreatment = {
  treatment: Treatment
  /** Their display name, or null when they have not set one. */
  wearerName: string | null
}

/** Treatments the signed-in person may look at but not change: other wearers in the household. */
export type SharedTreatmentRepository = {
  /** Another household member's live treatment, or null when nobody else has one. */
  findShared: () => Promise<SharedTreatment | null>
}
