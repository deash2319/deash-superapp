import { Button } from '@/lib/ui/button'
import type { MoneyError } from '../../domain/money.constants'

type MoneyUnsentNoticeProps = {
  /** Why the bill was refused. */
  error: MoneyError | null
  partnerName: string
  /** The bill as the other person left it, in words; null when this month does not have it. */
  theirs: string | null
  /** A new bill is thrown away with Delete; for an edit that would delete the saved bill. */
  isNew: boolean
  onRetry: () => void
  onDiscard: () => void
}

const reasonFor = (error: MoneyError | null) =>
  error === 'invalid-input'
    ? 'Something in it was not accepted, such as a category that was removed. Check it and save it.'
    : 'Check it and save it, or send it again as it is.'

/** Inside the form of a bill that could not be saved: why, and what can be done about it. */
export const MoneyUnsentNotice = ({
  error,
  partnerName,
  theirs,
  isNew,
  onRetry,
  onDiscard,
}: MoneyUnsentNoticeProps) => {
  const isConflict = error === 'changed-meanwhile'
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
      <p>
        {isConflict
          ? `${partnerName} changed this bill too.${theirs === null ? '' : ` It is now ${theirs}.`} Yours is below.`
          : `This is not saved yet. ${reasonFor(error)}`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ghost" onClick={onRetry}>
          {isConflict ? 'Save mine' : 'Try again'}
        </Button>
        {!isNew && (
          <Button type="button" variant="ghost" onClick={onDiscard}>
            {isConflict ? `Keep ${partnerName}’s` : 'Discard my change'}
          </Button>
        )}
      </div>
    </div>
  )
}
