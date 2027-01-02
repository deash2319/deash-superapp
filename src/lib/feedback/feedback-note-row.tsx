import { cn } from '@/lib/utils'
import { ClosedBadge, FollowUpBadge, KIND_COPY } from './feedback-badges'
import { latestRemark, type FeedbackNote } from './feedback-note.entity'

export type FeedbackNoteRowProps = { note: FeedbackNote; onOpen: () => void }

/**
 * One note in a list: bulb or bug, two lines of the note, its latest remark and who wrote it. The
 * rest (screen, date, screenshot) is in the note itself, which opens on tap.
 */
export const FeedbackNoteRow = ({ note, onOpen }: FeedbackNoteRowProps) => {
  const { label, Icon, tone } = KIND_COPY[note.kind]
  const remark = latestRemark(note)
  const isFollowUp = note.status === 'follow_up'
  const isWontDo = note.status === 'wont_do'
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className="flex min-h-11 w-full items-start gap-3 rounded-md py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', tone)} />
        <span className="sr-only">{label}: </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 wrap-anywhere">{note.body}</span>
          {(remark || isFollowUp || isWontDo) && (
            <span className="flex min-w-0 items-center gap-2 type-caption">
              {isFollowUp && <FollowUpBadge />}
              {isWontDo && <ClosedBadge status="wont_do" />}
              {remark && (
                <span className="truncate">{isFollowUp ? `Still wrong: ${remark}` : remark}</span>
              )}
            </span>
          )}
        </span>
        {note.authorName && (
          <span className="max-w-24 shrink-0 truncate type-caption">{note.authorName}</span>
        )}
      </button>
    </li>
  )
}
