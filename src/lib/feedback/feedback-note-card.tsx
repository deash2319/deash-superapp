import { ImageIcon } from 'lucide-react'
import { Card } from '@/lib/ui/card'
import { BacklogBadge, ClosedBadge, FollowUpBadge, KindBadge } from './feedback-badges'
import { formatShortDate } from './feedback-copy'
import { screenLabel, type FeedbackNote } from './feedback-note.entity'

export type FeedbackNoteCardProps = {
  note: FeedbackNote
  appName: string
  /** Leaves the app's name out, where every note is about the same app. */
  showApp?: boolean
  onOpen: () => void
}

/** One note in a list. Tapping it opens the note in full. */
export const FeedbackNoteCard = ({
  note,
  appName,
  showApp = true,
  onOpen,
}: FeedbackNoteCardProps) => {
  const where = screenLabel(note.appSlug, note.screen)
  return (
    <li>
      <Card
        as="button"
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className="flex w-full flex-col gap-2 p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 type-caption">
          <KindBadge kind={note.kind} />
          {(note.status === 'done' || note.status === 'wont_do') && (
            <ClosedBadge status={note.status} />
          )}
          {note.status === 'backlog' && <BacklogBadge />}
          {note.status === 'follow_up' && <FollowUpBadge />}
          {note.photoPath && (
            <ImageIcon aria-label="Has a screenshot" role="img" className="size-4 shrink-0" />
          )}
          <span>
            {note.authorName && `${note.authorName} · `}
            {showApp ? `${appName} · ${where}` : where}
          </span>
          <span className="ml-auto">
            {note.doneAt
              ? `Closed ${formatShortDate(note.doneAt)}`
              : formatShortDate(note.createdAt)}
          </span>
        </span>
        <span className="line-clamp-3 whitespace-pre-wrap">{note.body}</span>
        {(note.status === 'done' || note.status === 'wont_do') && note.closeRemark && (
          <span className="line-clamp-2 border-l-2 pl-2 type-caption">{note.closeRemark}</span>
        )}
        {/* An open note's remark shows too (feedback of 22 Dec), such as more detail. */}
        {(note.status === 'open' || note.status === 'backlog') && note.closeRemark && (
          <span className="line-clamp-2 border-l-2 pl-2 type-caption">
            Remark: {note.closeRemark}
          </span>
        )}
        {note.status === 'follow_up' && note.followUpNote && (
          <span className="line-clamp-2 border-l-2 pl-2 type-caption">
            Still wrong: {note.followUpNote}
          </span>
        )}
      </Card>
    </li>
  )
}
