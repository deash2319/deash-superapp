import 'server-only'
import type { AssistantSource } from '@/lib/assistant/assistant.types'
import { countryName } from '../domain/pins-country.entity'
import { hoursLines } from '../domain/pins-hours.entity'
import { priceLabel } from '../domain/pins-price.entity'
import { KIND_LABELS } from '../domain/pins.constants'
import type { PinsOverview } from './pins.container'
import { openPins } from './pins.queries'

/** Newest first, so a long list does not crowd out the question. */
const MOST_PLACES = 120

/** Approved places, as plain facts. No ids, photos or links. */
export const summarisePlaces = ({ places }: PinsOverview) =>
  places
    .filter(({ status, closure }) => status === 'approved' && closure !== 'closed')
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    .slice(0, MOST_PLACES)
    .map((place) => ({
      name: place.name,
      kind: KIND_LABELS[place.kind],
      why: place.summary,
      where: [place.area, place.city, countryName(place.country)].filter(Boolean).join(', '),
      address: place.address,
      price: priceLabel(place),
      cuisines: place.cuisines,
      hours: hoursLines(place.hours).map(({ days, times }) => `${days} ${times}`),
      goodFor: place.vibes,
      warnings: place.warnings,
      mayHaveClosed: place.closure === 'maybe-closed',
    }))

/** What the Our Hub assistant may read from Places: everything is shared by both of us. */
export const createPinsAssistantSource = ({
  slug,
  name,
}: {
  slug: string
  name: string
}): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'pins.places',
      label: `${name}: saved places`,
      description:
        'Places to eat and see that were saved and approved: what each is, why to go, where, ' +
        'price for one person, cuisine, opening hours, what it is good for and warnings.',
      run: async () => {
        const app = await openPins()
        if (!app.ok) throw new Error(`pins: read failed: ${app.error}`)
        return summarisePlaces(await app.value.getOverview())
      },
    },
  ],
  suggestions: ['Where could we go for a date near Bugis?', 'Which saved cafes open on Mondays?'],
})
