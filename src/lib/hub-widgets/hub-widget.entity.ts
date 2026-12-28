import { z } from 'zod'

/**
 * How much of a row a widget takes. On a laptop a row is 12 columns, on a phone 6; see
 * `WIDGET_SPANS` in `hub-widget-spans.ts` for how many each size takes.
 */
export const WIDGET_SIZES = ['mini', 'small', 'medium', 'wide', 'large', 'full'] as const
export type WidgetSize = (typeof WIDGET_SIZES)[number]

export const WIDGET_SIZE_LABELS: Record<WidgetSize, string> = {
  mini: 'Mini',
  small: 'Small',
  medium: 'Medium',
  wide: 'Wide',
  large: 'Large',
  full: 'Full width',
}

/** How the Add widget list groups them, in this order. */
export const WIDGET_GROUPS = ['numbers', 'graphs', 'utilities', 'apps'] as const
export type WidgetGroup = (typeof WIDGET_GROUPS)[number]

export const WIDGET_GROUP_LABELS: Record<WidgetGroup, string> = {
  numbers: 'Numbers and dates',
  graphs: 'Graphs',
  utilities: 'Tools',
  apps: 'Links to apps',
}

/** More than anyone would fit on a home page; stops a bad request from saving a huge list. */
export const MAX_WIDGETS = 60
const MAX_OPTIONS = 10

/** `<slug>.<name>`, such as `macros.week` or `hub.ask`. */
export const widgetIdSchema = z.string().regex(/^[a-z][a-z0-9]*\.[a-z][a-z0-9-]*$/)

/** What a widget remembers about itself, such as which event it counts down to. */
export const widgetOptionsSchema = z
  .record(z.string().min(1).max(40), z.union([z.string().max(200), z.number(), z.boolean()]))
  .refine((options) => Object.keys(options).length <= MAX_OPTIONS)
export type WidgetOptions = z.output<typeof widgetOptionsSchema>

/** One widget on someone's home: which one, how wide, and its own options. */
export const widgetPlacementSchema = z.object({
  id: widgetIdSchema,
  size: z.enum(WIDGET_SIZES),
  options: widgetOptionsSchema.optional(),
})
export type WidgetPlacement = z.output<typeof widgetPlacementSchema>

/** A whole home, in order. Each widget can be on it once. */
export const widgetListSchema = z
  .array(widgetPlacementSchema)
  .max(MAX_WIDGETS)
  .refine((list) => new Set(list.map((item) => item.id)).size === list.length, {
    message: 'A widget can be on the page once.',
  })

/**
 * A saved list as it can still be shown: entries that no longer make sense are left out one by
 * one, so an old or damaged entry never costs the person the rest of their page.
 */
export const readWidgetList = (saved: unknown): WidgetPlacement[] | null => {
  if (!Array.isArray(saved)) return null
  const seen = new Set<string>()
  return saved
    .flatMap((entry) => {
      const parsed = widgetPlacementSchema.safeParse(entry)
      if (!parsed.success || seen.has(parsed.data.id)) return []
      seen.add(parsed.data.id)
      return [parsed.data]
    })
    .slice(0, MAX_WIDGETS)
}

type Known = { id: string; sizes: readonly WidgetSize[] }

/**
 * Pairs each entry with its widget. An id nobody provides any more is skipped, and a size the
 * widget no longer comes in becomes its first one.
 */
export const matchPlacements = <W extends Known, P extends WidgetPlacement>(
  placements: readonly P[],
  widgets: readonly W[],
): { widget: W; placement: P }[] =>
  placements.flatMap((placement) => {
    const widget = widgets.find((candidate) => candidate.id === placement.id)
    if (!widget) return []
    const size = widget.sizes.includes(placement.size) ? placement.size : widget.sizes[0]
    return size ? [{ widget, placement: { ...placement, size } }] : []
  })
