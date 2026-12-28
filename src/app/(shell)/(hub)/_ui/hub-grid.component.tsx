import { Suspense } from 'react'
import { HubWidgetBoundary } from '@/lib/hub-widgets/hub-widget-boundary'
import { matchPlacements } from '@/lib/hub-widgets/hub-widget.entity'
import { HubWidgetSkeleton } from '@/lib/hub-widgets/hub-widget-skeleton'
import { WIDGET_GRID, WIDGET_SPANS } from '@/lib/hub-widgets/hub-widget-spans'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { cn } from '@/lib/utils'
import type { StartingPlacement } from './hub-starting-layout'

type HubGridProps = { placements: readonly StartingPlacement[]; widgets: readonly HubWidget[] }

/** The widgets in their places. Each loads and fails by itself, so a slow one holds up nobody. */
export const HubGrid = ({ placements, widgets }: HubGridProps) => (
  <ul aria-label="Widgets" className={WIDGET_GRID}>
    {matchPlacements(placements, widgets).map(({ widget, placement }) => (
      <li
        key={placement.id}
        data-size={placement.size}
        className={cn(
          'group/widget @container min-w-0',
          WIDGET_SPANS[placement.size],
          placement.isLaptopOnly && 'hidden lg:block',
          placement.hasRoomBelow && 'mb-2',
        )}
      >
        <HubWidgetBoundary name={widget.name}>
          <Suspense fallback={<HubWidgetSkeleton name={widget.name} />}>
            <widget.Body />
          </Suspense>
        </HubWidgetBoundary>
      </li>
    ))}
  </ul>
)
