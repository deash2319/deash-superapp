import {
  ArchiveIcon,
  BanIcon,
  BugIcon,
  CheckIcon,
  LightbulbIcon,
  RotateCcwIcon,
} from 'lucide-react'
import type { ClosedStatus, FeedbackKind } from './feedback-note.entity'

/** What each kind is called, and its icon, so an idea never reads like a bug. */
export const KIND_COPY: Record<
  FeedbackKind,
  { label: string; plural: string; Icon: typeof BugIcon; tone: string }
> = {
  idea: { label: 'Idea', plural: 'Ideas', Icon: LightbulbIcon, tone: 'text-primary' },
  bug: { label: 'Bug', plural: 'Bugs', Icon: BugIcon, tone: 'text-destructive' },
}

/** How each way of closing a note is shown. */
export const CLOSED_COPY: Record<ClosedStatus, { label: string; Icon: typeof BugIcon }> = {
  done: { label: 'Done', Icon: CheckIcon },
  wont_do: { label: "Won't do", Icon: BanIcon },
}

const pill =
  'inline-flex shrink-0 items-center gap-1 rounded-full border border-current px-2 py-0.5 text-[13px] font-medium'

/** Idea or Bug, with its own icon and colour. */
export const KindBadge = ({ kind }: { kind: FeedbackKind }) => {
  const { label, Icon, tone } = KIND_COPY[kind]
  return (
    <span className={`${pill} ${tone}`}>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  )
}

/** Done or Won't do, on a closed note. */
export const ClosedBadge = ({ status }: { status: ClosedStatus }) => {
  const { label, Icon } = CLOSED_COPY[status]
  return (
    <span className={`${pill} text-muted-foreground`}>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  )
}

/** Shown on a note whose fix didn't work, so it reads as a second round, not a new note. */
export const FollowUpBadge = () => (
  <span className={`${pill} text-destructive`}>
    <RotateCcwIcon aria-hidden className="size-3.5" />
    Follow up
  </span>
)

/** Shown on a parked note, so it reads as "later", not forgotten. */
export const BacklogBadge = () => (
  <span className={`${pill} text-muted-foreground`}>
    <ArchiveIcon aria-hidden className="size-3.5" />
    Backlog
  </span>
)
