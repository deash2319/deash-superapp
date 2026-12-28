import { matchPlacements } from '@/lib/hub-widgets/hub-widget.entity'
import { HubWidgetSkeleton } from '@/lib/hub-widgets/hub-widget-skeleton'
import { WIDGET_GRID, WIDGET_SPANS } from '@/lib/hub-widgets/hub-widget-spans'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { cn } from '@/lib/utils'
import type { StartingPlacement } from './hub-starting-layout'

type HubGridProps = { placements: readonly StartingPlacement[]; widgets: readonly HubWidget[] }

/**
 * The page before the server knows whose it is: links work at once, and widgets that read data
 * hold their place. `HubEditableHome` takes over with the same classes, so nothing jumps.
 */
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
        {widget.isStatic ? <widget.Body /> : <HubWidgetSkeleton name={widget.name} />}
      </li>
    ))}
  </ul>
)

/** Blank cards for someone who arranged their own page, until it comes. */
export const HubGridWait = () => (
  <div className={WIDGET_GRID}>
    {(['wide', 'wide', 'medium', 'medium', 'medium'] as const).map((size, index) => (
      <div key={index} className={WIDGET_SPANS[size]}>
        <HubWidgetSkeleton name="your home page" />
      </div>
    ))}
  </div>
)
