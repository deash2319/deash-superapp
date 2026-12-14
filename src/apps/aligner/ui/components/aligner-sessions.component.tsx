import {
  formatHoursMinutes,
  formatTime,
  isSameDay,
  minutesBetween,
} from '../../domain/aligner-day.entity'
import type { WearSegment } from '../../domain/aligner-wear-day.entity'
import { ListRow } from '@/lib/ui/list-row'

type AlignerSessionsProps = {
  segments: readonly WearSegment[]
  now: Date
  /** Left out while viewing someone else's treatment, so nothing can be edited. */
  onEdit?: (segment: WearSegment) => void
}

/** The day's worn and out stretches, newest first. A finished time out can be edited. */
export const AlignerSessions = ({ segments, now, onEdit }: AlignerSessionsProps) => (
  <section aria-label="Sessions" className="flex flex-col">
    <h2 className="type-heading">Sessions</h2>
    {segments.length === 0 && <p className="py-4 type-caption">Nothing tracked on this day.</p>}
    <ul className="-mx-4 divide-y">
      {segments.toReversed().map((segment) => {
        const title = segment.kind === 'in' ? 'Worn' : 'Out'
        const subtitle = `${formatTime(segment.from)} – ${
          segment.isLive && isSameDay(segment.to, now) ? 'now' : formatTime(segment.to)
        }`
        const duration = formatHoursMinutes(minutesBetween(segment.from, segment.to))
        const trailing = <span className="type-caption">{duration}</span>
        const canEdit = onEdit && segment.kind === 'out' && !segment.isLive
        return (
          <li key={`${segment.kind}-${segment.from.getTime()}`}>
            {canEdit ? (
              <ListRow asChild title={title} subtitle={subtitle} trailing={trailing}>
                <button type="button" onClick={() => onEdit(segment)} />
              </ListRow>
            ) : (
              <ListRow title={title} subtitle={subtitle} trailing={trailing} />
            )}
          </li>
        )
      })}
    </ul>
  </section>
)
