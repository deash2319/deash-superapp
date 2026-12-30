import { z } from 'zod'
import { LAPTOP_LAYOUTS, type LaptopLayout } from './calendar.constants'

/** How one person likes to see the calendar. Each has their own; neither sees the other's. */
export type ViewSettings = {
  /** On a wide screen: the laptop views, or the phone's own in the middle. */
  laptopLayout: LaptopLayout
  /** Whether evenings with nothing planned are marked. */
  showsFreeEvenings: boolean
}

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  laptopLayout: 'wide',
  showsFreeEvenings: false,
}

export const viewSettingsChangeSchema = z
  .object({
    laptopLayout: z.enum(LAPTOP_LAYOUTS).optional(),
    showsFreeEvenings: z.boolean().optional(),
  })
  .refine((change) => Object.keys(change).length > 0, { message: 'Nothing to change.' })
export type ViewSettingsChange = z.infer<typeof viewSettingsChangeSchema>
