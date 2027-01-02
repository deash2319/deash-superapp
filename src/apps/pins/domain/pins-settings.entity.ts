import { z } from 'zod'
import { HOME_COUNTRY } from './pins-country.entity'

/** How one of us likes Places. Private to them. */
export type PersonSettings = {
  id: string
  ownerId: string
  /** The country the app opens on. */
  country: string
  isAfterVisitOn: boolean
  isDateNightOn: boolean
  isClosedCheckOn: boolean
}

export const settingsChangeSchema = z
  .strictObject({
    country: z.string().regex(/^[A-Z]{2}$/),
    isAfterVisitOn: z.boolean(),
    isDateNightOn: z.boolean(),
    isClosedCheckOn: z.boolean(),
  })
  .partial()
export type SettingsChange = z.infer<typeof settingsChangeSchema>

/** Where everyone starts: at home, with every reminder on. */
export const defaultSettings = (id: string, ownerId: string): PersonSettings => ({
  id,
  ownerId,
  country: HOME_COUNTRY,
  isAfterVisitOn: true,
  isDateNightOn: true,
  isClosedCheckOn: true,
})
