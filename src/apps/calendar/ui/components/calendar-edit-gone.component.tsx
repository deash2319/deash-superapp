import { useEffect, useId, useRef } from 'react'
import { Button } from '@/lib/ui/button'

type CalendarEditGoneProps = {
  isBusy: boolean
  onAddAgain: () => void
  onClose: () => void
}

/** Shown in a form whose event the other person deleted meanwhile, so nothing typed is lost. */
export const CalendarEditGone = ({ isBusy, onAddAgain, onClose }: CalendarEditGoneProps) => {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  // Brings it into view after a save. It can also come up by itself, when the calendar is read
  // again, and must then not take the keyboard away from someone typing.
  useEffect(() => {
    if (!document.activeElement?.matches('input, textarea, select')) heading.current?.focus()
  }, [])

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-primary bg-background p-3 text-sm"
    >
      <h3 id={headingId} ref={heading} tabIndex={-1} className="font-medium outline-none">
        This was deleted since you opened it
      </h3>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
          Close
        </Button>
        <Button type="button" className="flex-1" disabled={isBusy} onClick={onAddAgain}>
          Add it again
        </Button>
      </div>
    </div>
  )
}
