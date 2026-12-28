import { z } from 'zod'
import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'

/** The hub's two looks (ADR-0025): the original page, or glass cards over a landscape. */
export const HUB_STYLES = ['classic', 'glass'] as const
export type HubStyle = (typeof HUB_STYLES)[number]
export const HUB_STYLE_LABELS: Record<HubStyle, string> = { classic: 'Classic', glass: 'Glass' }

/** Style and widgets are kept apart for these two. A laptop is 1024 px and up (ADR-0021). */
export const HUB_SCREENS = ['laptop', 'phone'] as const
export type HubScreen = (typeof HUB_SCREENS)[number]
export const hubScreenSchema = z.enum(HUB_SCREENS)
export const LAPTOP_QUERY = '(min-width: 64rem)'

/** What can move over the backdrop. `match` picks the one that suits the scene. */
export const HUB_EFFECTS = ['match', 'snow', 'rain', 'petals', 'fireflies', 'none'] as const
export type HubEffect = (typeof HUB_EFFECTS)[number]
export type FallingEffect = Exclude<HubEffect, 'match'>
export const HUB_EFFECT_LABELS: Record<HubEffect, string> = {
  match: 'Match backdrop',
  snow: 'Snow',
  rain: 'Rain',
  petals: 'Petals',
  fireflies: 'Fireflies',
  none: 'Nothing',
}

/** The landscapes behind Glass. Files are `public/hub/<id>.webp` and `<id>-thumb.webp`. */
export const HUB_BACKDROPS = ['valley', 'city', 'blossom', 'forest'] as const
export type HubBackdrop = (typeof HUB_BACKDROPS)[number]
export const HUB_BACKDROP_INFO: Record<HubBackdrop, { name: string; effect: FallingEffect }> = {
  valley: { name: 'Snowy valley', effect: 'snow' },
  city: { name: 'Rainy city', effect: 'rain' },
  blossom: { name: 'Blossom hills', effect: 'petals' },
  forest: { name: 'Forest dusk', effect: 'fireflies' },
}

/** How one person's hub looks. Each part falls back by itself, so an old value costs only itself. */
export const hubLookSchema = z.object({
  laptopStyle: z.enum(HUB_STYLES).catch('classic'),
  phoneStyle: z.enum(HUB_STYLES).catch('classic'),
  backdrop: z.enum(HUB_BACKDROPS).catch('valley'),
  effect: z.enum(HUB_EFFECTS).catch('match'),
})
export type HubLook = z.output<typeof hubLookSchema>

/** Nothing saved: Classic on both screens. */
export const DEFAULT_LOOK: HubLook = {
  laptopStyle: 'classic',
  phoneStyle: 'classic',
  backdrop: 'valley',
  effect: 'match',
}

/** What a save may change. Unlike reading, an unknown value here is refused. */
export const hubLookChangeSchema = z
  .strictObject({
    laptopStyle: z.enum(HUB_STYLES),
    phoneStyle: z.enum(HUB_STYLES),
    backdrop: z.enum(HUB_BACKDROPS),
    effect: z.enum(HUB_EFFECTS),
  })
  .partial()
export type HubLookChange = z.output<typeof hubLookChangeSchema>

/** One person's hub: its look, and their widgets per screen (null: they never arranged them). */
export type HubPrefs = {
  look: HubLook
  widgets: Record<HubScreen, WidgetPlacement[] | null>
}

export const DEFAULT_HUB_PREFS: HubPrefs = {
  look: DEFAULT_LOOK,
  widgets: { laptop: null, phone: null },
}

/** Expected failures: a value we don't know, or nobody signed in to a household. */
export type HubPrefsError = 'invalid-input' | 'signed-out'

export const styleOn = (look: HubLook, screen: HubScreen): HubStyle =>
  screen === 'laptop' ? look.laptopStyle : look.phoneStyle

/** What actually falls, once "match" has been worked out. */
export const fallingEffect = ({ effect, backdrop }: HubLook): FallingEffect =>
  effect === 'match' ? HUB_BACKDROP_INFO[backdrop].effect : effect
