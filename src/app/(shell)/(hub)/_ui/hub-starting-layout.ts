import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'

/** A starting layout is one list for both screens; a few cards are only worth a laptop's room. */
export type StartingPlacement = WidgetPlacement & {
  isLaptopOnly?: boolean
  /** A little more room below, so the cards stand apart from the tiles. */
  hasRoomBelow?: boolean
}

/**
 * The home of anyone who has not arranged their own: what is next, Ask, and a tile for every app.
 * One list for both screens, so it can be sent before the server knows who is asking.
 */
export const startingLayout = (apps: readonly { slug: string }[]): StartingPlacement[] => [
  { id: 'hub.next-event-sample', size: 'large', hasRoomBelow: true },
  { id: 'hub.countdown-sample', size: 'medium', isLaptopOnly: true, hasRoomBelow: true },
  { id: 'hub.ask', size: 'full', hasRoomBelow: true },
  { id: 'hub.apps-heading', size: 'full' },
  ...apps.map(({ slug }) => ({ id: `${slug}.link`, size: 'small' as const })),
]
