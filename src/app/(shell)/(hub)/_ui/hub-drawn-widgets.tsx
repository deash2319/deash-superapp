import { Suspense, type ReactNode } from 'react'
import { matchPlacements, type WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import { HubWidgetBoundary } from '@/lib/hub-widgets/hub-widget-boundary'
import { HubWidgetSkeleton } from '@/lib/hub-widgets/hub-widget-skeleton'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import type { DrawnWidget } from './hub-editable-home.component'

const alone = (name: string, content: ReactNode) => (
  <HubWidgetBoundary name={name}>
    <Suspense fallback={<HubWidgetSkeleton name={name} />}>{content}</Suspense>
  </HubWidgetBoundary>
)

/**
 * Draws the widgets of a page, each loading and failing by itself so a slow one holds up nobody.
 * Only those on the page are drawn, so nothing is read for a widget that is not shown.
 */
export const drawWidgets = (
  placements: readonly WidgetPlacement[],
  widgets: readonly HubWidget[],
): Record<string, DrawnWidget> =>
  Object.fromEntries(
    matchPlacements(placements, widgets).map(({ widget: { id, name, Body, Settings } }) => [
      id,
      { body: alone(name, <Body />), settings: Settings ? alone(name, <Settings />) : null },
    ]),
  )
