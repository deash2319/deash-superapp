import { ClosedBadge, KindBadge } from './feedback-badges'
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
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className="flex w-full flex-col gap-2 rounded-lg bg-card p-4 text-left text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 type-caption">
          <KindBadge kind={note.kind} />
          {note.status !== 'open' && <ClosedBadge status={note.status} />}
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
        {note.status !== 'open' && note.closeRemark && (
          <span className="line-clamp-2 border-l-2 pl-2 type-caption">{note.closeRemark}</span>
        )}
      </button>
    </li>
  )
}
